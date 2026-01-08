import { PrismaClient } from '@prisma/client';

export async function cleanupDatabase(prisma: PrismaClient) {
  await prisma.vehicleType.deleteMany();
  await prisma.make.deleteMany();
}

export const mockMakeData = {
  makeId: 440,
  makeName: 'FORD',
  vehicleTypes: [
    {
      vehicleTypeId: 2,
      vehicleTypeName: 'Passenger Car',
    },
    {
      vehicleTypeId: 7,
      vehicleTypeName: 'Multipurpose Passenger Vehicle (MPV)',
    },
  ],
};

export const mockTransformedMake = {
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

