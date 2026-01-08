import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { parseString } from 'xml2js';
import { PrismaService } from '../prisma/prisma.service';
import {
  MakeXML,
  VehicleTypeXML,
  TransformedMake,
  TransformedVehicleType,
} from './interfaces';

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private get nhtsaBaseUrl(): string {
    return this.configService.get<string>(
      'NHTSA_API_BASE_URL',
      'https://vpic.nhtsa.dot.gov/api',
    );
  }

  async ingestAllData(): Promise<TransformedMake[]> {
    this.logger.log('Starting data ingestion...');

    const makes = await this.fetchAllMakes();
    this.logger.log(`Fetched ${makes.length} makes`);

    const transformedData: TransformedMake[] = [];

    for (const make of makes) {
      try {
        const vehicleTypes = await this.fetchVehicleTypesForMake(
          parseInt(make.Make_ID[0]),
        );

        transformedData.push({
          makeId: make.Make_ID[0],
          makeName: make.Make_Name[0],
          vehicleTypes: vehicleTypes.map((vt) => ({
            typeId: vt.VehicleTypeId[0],
            typeName: vt.VehicleTypeName[0],
          })),
        });
      } catch (error) {
        this.logger.error(
          `Error fetching vehicle types for make ${make.Make_ID[0]}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
        transformedData.push({
          makeId: make.Make_ID[0],
          makeName: make.Make_Name[0],
          vehicleTypes: [],
        });
      }
    }

    await this.persistToDatabase(transformedData);

    return transformedData;
  }
  
  private async fetchAllMakes(): Promise<MakeXML[]> {
    const url = `${this.nhtsaBaseUrl}/vehicles/getallmakes?format=XML`;
    const response = await firstValueFrom(this.httpService.get(url));

    return new Promise((resolve, reject) => {
      parseString(response.data, (err, result) => {
        if (err) {
          this.logger.error(`XML parsing error: ${err.message}`);
          reject(err);
          return;
        }

        const makes = result?.Response?.Results?.[0]?.AllVehicleMakes || [];
        resolve(makes);
      });
    });
  }

  private async fetchVehicleTypesForMake(
    makeId: number,
  ): Promise<VehicleTypeXML[]> {
    const url = `${this.nhtsaBaseUrl}/vehicles/GetVehicleTypesForMakeId/${makeId}?format=xml`;
    const response = await firstValueFrom(this.httpService.get(url));

    return new Promise((resolve, reject) => {
      parseString(response.data, (err, result) => {
        if (err) {
          this.logger.error(`XML parsing error for make ${makeId}: ${err.message}`);
          reject(err);
          return;
        }

        const vehicleTypes = result?.Response?.Results?.[0]?.VehicleTypesForMakeIds || [];
        resolve(vehicleTypes);
      });
    });
  }

  private async persistToDatabase(data: TransformedMake[]): Promise<void> {
    for (const make of data) {
      try {
        const dbMake = await this.prisma.make.upsert({
          where: { makeId: parseInt(make.makeId) },
          update: { makeName: make.makeName },
          create: {
            makeId: parseInt(make.makeId),
            makeName: make.makeName,
          },
        });

        await this.prisma.vehicleType.deleteMany({
          where: { makeId: dbMake.id },
        });

        if (make.vehicleTypes.length > 0) {
          await this.prisma.vehicleType.createMany({
            data: make.vehicleTypes.map((vt) => ({
              makeId: dbMake.id,
              vehicleTypeId: parseInt(vt.typeId),
              vehicleTypeName: vt.typeName,
            })),
          });
        }
      } catch (error) {
        this.logger.error(
          `Error persisting make ${make.makeId}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
      }
    }
  }

  async getTransformedData(): Promise<TransformedMake[]> {
    const makes = await this.prisma.make.findMany({
      include: { vehicleTypes: true },
    });

    return makes.map((make) => ({
      makeId: make.makeId.toString(),
      makeName: make.makeName,
      vehicleTypes: make.vehicleTypes.map((vt) => ({
        typeId: vt.vehicleTypeId.toString(),
        typeName: vt.vehicleTypeName,
      })),
    }));
  }
}