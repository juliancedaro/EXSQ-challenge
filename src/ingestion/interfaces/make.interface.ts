export interface MakeXML {
  Make_ID: string[];
  Make_Name: string[]
}

export interface VehicleTypeXML {
  VehicleTypeId: string[];
  VehicleTypeName: string[];
}

export interface TransformedMake {
  makeId: string;
  makeName: string;
  vehicleTypes: TransformedVehicleType[];
}

export interface TransformedVehicleType {
  typeId: string;
  typeName: string;
}