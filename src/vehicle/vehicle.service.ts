import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class VehicleService {
  private readonly logger = new Logger(VehicleService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAllMakes() {
    try {
      const makes = await this.prisma.make.findMany({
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

      return makes.map((make) => ({
        makeId: make.makeId.toString(),
        makeName: make.makeName,
        vehicleTypes: make.vehicleTypes.map((vt) => ({
          typeId: vt.vehicleTypeId.toString(),
          typeName: vt.vehicleTypeName,
        })),
      }));
    } catch (error) {
      this.logger.error(`Failed to fetch all makes: ${error.message}`);
      throw error;
    }
  }

  async findMakeById(makeId: string) {
    try {
      const make = await this.prisma.make.findUnique({
        where: {
          makeId: parseInt(makeId),
        },
        include: {
          vehicleTypes: {
            orderBy: {
              vehicleTypeName: 'asc',
            },
          },
        },
      });

      if (!make) {
        return null;
      }

      return {
        makeId: make.makeId.toString(),
        makeName: make.makeName,
        vehicleTypes: make.vehicleTypes.map((vt) => ({
          typeId: vt.vehicleTypeId.toString(),
          typeName: vt.vehicleTypeName,
        })),
      };
    } catch (error) {
      this.logger.error(`Failed to fetch make ${makeId}: ${error.message}`);
      throw error;
    }
  }

  async findMakesByName(searchTerm: string) {
    try {
      const makes = await this.prisma.make.findMany({
        where: {
          makeName: {
            contains: searchTerm,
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

      return makes.map((make) => ({
        makeId: make.makeId.toString(),
        makeName: make.makeName,
        vehicleTypes: make.vehicleTypes.map((vt) => ({
          typeId: vt.vehicleTypeId.toString(),
          typeName: vt.vehicleTypeName,
        })),
      }));
    } catch (error) {
      this.logger.error(
        `Failed to search makes by name: ${error.message}`,
      );
      throw error;
    }
  }
}

