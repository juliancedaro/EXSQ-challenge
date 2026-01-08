import { Resolver, Query, Args, ID } from '@nestjs/graphql';
import { VehicleService } from './vehicle.service';
import { MakeDto } from './dto/make.dto';

@Resolver(() => MakeDto)
export class VehicleResolver {
  constructor(private readonly vehicleService: VehicleService) {}

  @Query(() => [MakeDto], {
    description: 'Retrieve all vehicle makes with their associated vehicle types',
  })
  async makes(): Promise<MakeDto[]> {
    return this.vehicleService.findAllMakes();
  }

  @Query(() => MakeDto, {
    nullable: true,
    description: 'Retrieve a specific vehicle make by its ID',
  })
  async make(
    @Args('makeId', { type: () => ID }) makeId: string,
  ): Promise<MakeDto | null> {
    return this.vehicleService.findMakeById(makeId);
  }

  @Query(() => [MakeDto], {
    description: 'Search vehicle makes by name (case-insensitive partial match)',
  })
  async searchMakes(
    @Args('searchTerm') searchTerm: string,
  ): Promise<MakeDto[]> {
    return this.vehicleService.findMakesByName(searchTerm);
  }
}

