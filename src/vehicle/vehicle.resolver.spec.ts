import { Test, TestingModule } from '@nestjs/testing';
import { VehicleResolver } from './vehicle.resolver';
import { VehicleService } from './vehicle.service';
import { MakeDto } from './dto/make.dto';

describe('VehicleResolver', () => {
  let resolver: VehicleResolver;
  let vehicleService: jest.Mocked<VehicleService>;

  const mockMakeDto: MakeDto = {
    makeId: '440',
    makeName: 'FORD',
    vehicleTypes: [
      { typeId: '2', typeName: 'Passenger Car' },
      {
        typeId: '7',
        typeName: 'Multipurpose Passenger Vehicle (MPV)',
      },
    ],
  };

  beforeEach(async () => {
    const mockVehicleService = {
      findAllMakes: jest.fn(),
      findMakeById: jest.fn(),
      findMakesByName: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VehicleResolver,
        {
          provide: VehicleService,
          useValue: mockVehicleService,
        },
      ],
    }).compile();

    resolver = module.get<VehicleResolver>(VehicleResolver);
    vehicleService = module.get(VehicleService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('makes', () => {
    it('should return all makes', async () => {
      const mockMakes = [mockMakeDto];
      vehicleService.findAllMakes.mockResolvedValue(mockMakes);

      const result = await resolver.makes();

      expect(vehicleService.findAllMakes).toHaveBeenCalled();
      expect(result).toEqual(mockMakes);
    });
  });

  describe('make', () => {
    it('should return a make by ID', async () => {
      vehicleService.findMakeById.mockResolvedValue(mockMakeDto);

      const result = await resolver.make('440');

      expect(vehicleService.findMakeById).toHaveBeenCalledWith('440');
      expect(result).toEqual(mockMakeDto);
    });

    it('should return null if make not found', async () => {
      vehicleService.findMakeById.mockResolvedValue(null);

      const result = await resolver.make('999');

      expect(result).toBeNull();
    });
  });

  describe('searchMakes', () => {
    it('should return makes matching search term', async () => {
      const mockMakes = [mockMakeDto];
      vehicleService.findMakesByName.mockResolvedValue(mockMakes);

      const result = await resolver.searchMakes('ford');

      expect(vehicleService.findMakesByName).toHaveBeenCalledWith('ford');
      expect(result).toEqual(mockMakes);
    });
  });
});

