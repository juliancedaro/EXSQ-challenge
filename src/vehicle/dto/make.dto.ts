import { ObjectType, Field, ID } from '@nestjs/graphql';
import { VehicleTypeDto } from './vehicle-type.dto';

@ObjectType()
export class MakeDto {
  @Field(() => ID)
  makeId: string;

  @Field()
  makeName: string;

  @Field(() => [VehicleTypeDto])
  vehicleTypes: VehicleTypeDto[];
}

