import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { of, throwError } from 'rxjs';
import { IngestionService } from './ingestion.service';
import { PrismaService } from '../prisma/prisma.service';
import { MakeXML, VehicleTypeXML } from './interfaces';

type MockPrismaService = {
  make: {
    upsert: jest.Mock;
    findMany: jest.Mock;
  };
  vehicleType: {
    deleteMany: jest.Mock;
    createMany: jest.Mock;
  };
};

describe('IngestionService', () => {
  let service: IngestionService;
  let httpService: jest.Mocked<HttpService>;
  let prismaService: MockPrismaService;

  const mockMakeXML: MakeXML[] = [
    {
      Make_ID: ['440'],
      Make_Name: ['FORD'],
    },
    {
      Make_ID: ['441'],
      Make_Name: ['CHEVROLET'],
    },
  ];

  const mockVehicleTypeXML: VehicleTypeXML[] = [
    {
      VehicleTypeId: ['2'],
      VehicleTypeName: ['Passenger Car'],
    },
    {
      VehicleTypeId: ['7'],
      VehicleTypeName: ['Multipurpose Passenger Vehicle (MPV)'],
    },
  ];

  const mockMakesXMLResponse = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Count>2</Count>
  <Message>Results returned successfully</Message>
  <Results>
    <AllVehicleMakes>
      <Make_ID>440</Make_ID>
      <Make_Name>FORD</Make_Name>
    </AllVehicleMakes>
    <AllVehicleMakes>
      <Make_ID>441</Make_ID>
      <Make_Name>CHEVROLET</Make_Name>
    </AllVehicleMakes>
  </Results>
</Response>`;

  const mockVehicleTypesXMLResponse = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Count>2</Count>
  <Message>Results returned successfully</Message>
  <SearchCriteria>Make ID: 440</SearchCriteria>
  <Results>
    <VehicleTypesForMakeIds>
      <VehicleTypeId>2</VehicleTypeId>
      <VehicleTypeName>Passenger Car</VehicleTypeName>
    </VehicleTypesForMakeIds>
    <VehicleTypesForMakeIds>
      <VehicleTypeId>7</VehicleTypeId>
      <VehicleTypeName>Multipurpose Passenger Vehicle (MPV)</VehicleTypeName>
    </VehicleTypesForMakeIds>
  </Results>
</Response>`;

  beforeEach(async () => {
    const mockHttpService = {
      get: jest.fn(),
    };

    const mockPrismaService = {
      make: {
        upsert: jest.fn() as jest.Mock,
        findMany: jest.fn() as jest.Mock,
      },
      vehicleType: {
        deleteMany: jest.fn() as jest.Mock,
        createMany: jest.fn() as jest.Mock,
      },
    };

    const mockConfigService = {
      get: jest.fn((key: string, defaultValue?: any) => {
        if (key === 'NHTSA_API_BASE_URL') {
          return 'https://vpic.nhtsa.dot.gov/api';
        }
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IngestionService,
        {
          provide: HttpService,
          useValue: mockHttpService,
        },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<IngestionService>(IngestionService);
    httpService = module.get(HttpService);
    prismaService = module.get(PrismaService) as unknown as MockPrismaService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('fetchAllMakes', () => {
    it('should fetch and parse all makes from XML API', async () => {
      httpService.get.mockReturnValue(
        of({ data: mockMakesXMLResponse }) as any,
      );

      const result = await (service as any).fetchAllMakes();

      expect(httpService.get).toHaveBeenCalledWith(
        'https://vpic.nhtsa.dot.gov/api/vehicles/getallmakes?format=XML',
      );
      expect(result).toHaveLength(2);
      expect(result[0].Make_ID[0]).toBe('440');
      expect(result[0].Make_Name[0]).toBe('FORD');
    });

    it('should handle XML parsing errors', async () => {
      httpService.get.mockReturnValue(of({ data: 'invalid xml' }) as any);

      await expect((service as any).fetchAllMakes()).rejects.toThrow();
    });

    it('should handle network errors', async () => {
      httpService.get.mockReturnValue(
        throwError(() => new Error('Network error')) as any,
      );

      await expect((service as any).fetchAllMakes()).rejects.toThrow('Network error');
    });
  });

  describe('fetchVehicleTypesForMake', () => {
    it('should fetch and parse vehicle types for a make', async () => {
      httpService.get.mockReturnValue(
        of({ data: mockVehicleTypesXMLResponse }) as any,
      );

      const result = await (service as any).fetchVehicleTypesForMake(440);

      expect(httpService.get).toHaveBeenCalledWith(
        'https://vpic.nhtsa.dot.gov/api/vehicles/GetVehicleTypesForMakeId/440?format=xml',
      );
      expect(result).toHaveLength(2);
      expect(result[0].VehicleTypeId[0]).toBe('2');
      expect(result[0].VehicleTypeName[0]).toBe('Passenger Car');
    });

    it('should handle errors when fetching vehicle types', async () => {
      httpService.get.mockReturnValue(
        throwError(() => new Error('Network error')) as any,
      );

      await expect(
        (service as any).fetchVehicleTypesForMake(440),
      ).rejects.toThrow('Network error');
    });
  });

  describe('ingestAllData', () => {
    it('should transform XML data to JSON structure', async () => {
      httpService.get
        .mockReturnValueOnce(of({ data: mockMakesXMLResponse }) as any)
        .mockReturnValueOnce(
          of({ data: mockVehicleTypesXMLResponse }) as any,
        )
        .mockReturnValueOnce(
          of({ data: mockVehicleTypesXMLResponse }) as any,
        );

      prismaService.make.upsert
        .mockResolvedValueOnce({ id: 1, makeId: 440, makeName: 'FORD' })
        .mockResolvedValueOnce({
          id: 2,
          makeId: 441,
          makeName: 'CHEVROLET',
        });

      prismaService.vehicleType.deleteMany.mockResolvedValue({ count: 0 });
      prismaService.vehicleType.createMany.mockResolvedValue({ count: 2 });

      const result = await service.ingestAllData();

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
      expect(result[1]).toEqual({
        makeId: '441',
        makeName: 'CHEVROLET',
        vehicleTypes: [
          { typeId: '2', typeName: 'Passenger Car' },
          {
            typeId: '7',
            typeName: 'Multipurpose Passenger Vehicle (MPV)',
          },
        ],
      });
    });

    it('should handle errors for individual makes gracefully', async () => {
      httpService.get
        .mockReturnValueOnce(of({ data: mockMakesXMLResponse }) as any)
        .mockReturnValueOnce(
          of({ data: mockVehicleTypesXMLResponse }) as any,
        )
        .mockReturnValueOnce(
          throwError(() => new Error('Network error')) as any,
        );

      prismaService.make.upsert
        .mockResolvedValueOnce({ id: 1, makeId: 440, makeName: 'FORD' })
        .mockResolvedValueOnce({
          id: 2,
          makeId: 441,
          makeName: 'CHEVROLET',
        });

      prismaService.vehicleType.deleteMany.mockResolvedValue({ count: 0 });
      prismaService.vehicleType.createMany.mockResolvedValue({ count: 2 });

      const result = await service.ingestAllData();

      expect(result).toHaveLength(2);
      expect(result[1].vehicleTypes).toEqual([]);
    });

    it('should persist transformed data to database', async () => {
      httpService.get
        .mockReturnValueOnce(of({ data: mockMakesXMLResponse }) as any)
        .mockReturnValueOnce(
          of({ data: mockVehicleTypesXMLResponse }) as any,
        )
        .mockReturnValueOnce(
          of({ data: mockVehicleTypesXMLResponse }) as any,
        );

      prismaService.make.upsert
        .mockResolvedValueOnce({ id: 1, makeId: 440, makeName: 'FORD' })
        .mockResolvedValueOnce({
          id: 2,
          makeId: 441,
          makeName: 'CHEVROLET',
        });

      prismaService.vehicleType.deleteMany.mockResolvedValue({ count: 0 });
      prismaService.vehicleType.createMany.mockResolvedValue({ count: 2 });

      await service.ingestAllData();

      expect(prismaService.make.upsert).toHaveBeenCalledTimes(2);
      expect(prismaService.vehicleType.deleteMany).toHaveBeenCalledTimes(2);
      expect(prismaService.vehicleType.createMany).toHaveBeenCalledTimes(2);
    });
  });

  describe('getTransformedData', () => {
    it('should retrieve and transform data from database', async () => {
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
          ],
        },
      ];

      prismaService.make.findMany.mockResolvedValue(mockMakes as any);

      const result = await service.getTransformedData();

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        makeId: '440',
        makeName: 'FORD',
        vehicleTypes: [
          { typeId: '2', typeName: 'Passenger Car' },
        ],
      });
    });
  });
});

