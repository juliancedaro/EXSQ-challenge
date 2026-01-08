import { Test, TestingModule } from '@nestjs/testing';
import { VehicleService } from './vehicle.service';
import { PrismaService } from '../prisma/prisma.service';

type MockPrismaService = {
  make: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
  };
};

describe('VehicleService', () => {
  let service: VehicleService;
  let prismaService: MockPrismaService;

  beforeEach(async () => {
    const mockPrismaService = {
      make: {
        findMany: jest.fn() as jest.Mock,
        findUnique: jest.fn() as jest.Mock,
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VehicleService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<VehicleService>(VehicleService);
    prismaService = module.get(PrismaService) as unknown as MockPrismaService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findAllMakes', () => {
    it('should return all makes with vehicle types', async () => {
      const mockMakes = [
        {
          id: 1,
          makeId: 440,
          makeName: 'FORD',
          vehicleTypes: [
            {
              id: 1,
              vehicleTypeId: 2,
              vehicleTypeName: 'Passenger Car',
            },
            {
              id: 2,
              vehicleTypeId: 7,
              vehicleTypeName: 'Multipurpose Passenger Vehicle (MPV)',
            },
          ],
        },
        {
          id: 2,
          makeId: 441,
          makeName: 'CHEVROLET',
          vehicleTypes: [
            {
              id: 3,
              vehicleTypeId: 2,
              vehicleTypeName: 'Passenger Car',
            },
          ],
        },
      ];

      prismaService.make.findMany.mockResolvedValue(mockMakes as any);

      const result = await service.findAllMakes();

      expect(prismaService.make.findMany).toHaveBeenCalledWith({
        include: {
          vehicleTypes: {
            orderBy: {
              vehicleTypeName: 'asc',
            },
          },
        },
        orderBy: {
          makeName: 'asc',
        },
      });

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        makeId: '440',
        makeName: 'FORD',
        vehicleTypes: [
          { typeId: '2', typeName: 'Passenger Car' },
          {
            typeId: '7',
            typeName: 'Multipurpose Passenger Vehicle (MPV)',
          },
        ],
      });
    });

    it('should handle database errors', async () => {
      prismaService.make.findMany.mockRejectedValue(
        new Error('Database error'),
      );

      await expect(service.findAllMakes()).rejects.toThrow('Database error');
    });
  });

  describe('findMakeById', () => {
    it('should return a make by ID', async () => {
      const mockMake = {
        id: 1,
        makeId: 440,
        makeName: 'FORD',
        vehicleTypes: [
          {
            id: 1,
            vehicleTypeId: 2,
            vehicleTypeName: 'Passenger Car',
          },
        ],
      };

      prismaService.make.findUnique.mockResolvedValue(mockMake as any);

      const result = await service.findMakeById('440');

      expect(prismaService.make.findUnique).toHaveBeenCalledWith({
        where: {
          makeId: 440,
        },
        include: {
          vehicleTypes: {
            orderBy: {
              vehicleTypeName: 'asc',
            },
          },
        },
      });

      expect(result).toEqual({
        makeId: '440',
        makeName: 'FORD',
        vehicleTypes: [{ typeId: '2', typeName: 'Passenger Car' }],
      });
    });

    it('should return null if make not found', async () => {
      prismaService.make.findUnique.mockResolvedValue(null);

      const result = await service.findMakeById('999');

      expect(result).toBeNull();
    });
  });

  describe('findMakesByName', () => {
    it('should return makes matching search term', async () => {
      const mockMakes = [
        {
          id: 1,
          makeId: 440,
          makeName: 'FORD',
          vehicleTypes: [],
        },
      ];

      prismaService.make.findMany.mockResolvedValue(mockMakes as any);

      const result = await service.findMakesByName('ford');

      expect(prismaService.make.findMany).toHaveBeenCalledWith({
        where: {
          makeName: {
            contains: 'ford',
            mode: 'insensitive',
          },
        },
        include: {
          vehicleTypes: {
            orderBy: {
              vehicleTypeName: 'asc',
            },
          },
        },
        orderBy: {
          makeName: 'asc',
        },
      });

      expect(result).toHaveLength(1);
      expect(result[0].makeName).toBe('FORD');
    });

    it('should return empty array if no matches found', async () => {
      prismaService.make.findMany.mockResolvedValue([]);

      const result = await service.findMakesByName('nonexistent');

      expect(result).toEqual([]);
    });
  });
});

