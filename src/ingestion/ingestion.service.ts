import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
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
    private readonly NHTSA_BASE_URL = "https://vpic.nhtsa.dot.gov/api";

    constructor (
      private readonly httpService: HttpService,
      private readonly prisma: PrismaService,
    ) {}

    async ingestAllData(): Promise<TransformedMake[]> {
      try {
        this.logger.log('Starting data ingestion process...');
  
        const makes = await this.fetchAllMakes();
        this.logger.log(`Fetched ${makes.length} makes`);
  
        const transformedData: TransformedMake[] = [];
  
        for (const make of makes) {
          try {
            const vehicleTypes = await this.fetchVehicleTypesForMake(
              parseInt(make.Make_ID[0]),
            );
  
            const transformedMake: TransformedMake = {
              makeId: make.Make_ID[0],
              makeName: make.Make_Name[0],
              vehicleTypes: vehicleTypes.map((vt) => ({
                typeId: vt.VehicleTypeId[0],
                typeName: vt.VehicleTypeName[0],
              })),
            };
  
            transformedData.push(transformedMake);
          } catch (error) {
            this.logger.error(
              `Error fetching vehicle types for make ${make.Make_ID[0]}: ${error.message}`,
            );
            transformedData.push({
              makeId: make.Make_ID[0],
              makeName: make.Make_Name[0],
              vehicleTypes: [],
            });
          }
        }
  
        this.logger.log(
          `Transformation complete. Total makes processed: ${transformedData.length}`,
        );
  
        await this.persistToDatabase(transformedData);
  
        return transformedData;
      } catch (error) {
        this.logger.error(`Data ingestion failed: ${error.message}`, error.stack);
        throw error;
      }
    }
  
    private async fetchAllMakes(): Promise<MakeXML[]> {
      try {
        const url = `${this.NHTSA_BASE_URL}/vehicles/getallmakes?format=XML`;
        this.logger.log(`Fetching all makes from: ${url}`);
  
        const response = await firstValueFrom(this.httpService.get(url));
        const xmlData = response.data;
  
        return new Promise((resolve, reject) => {
          parseString(xmlData, (err, result) => {
            if (err) {
              this.logger.error(`XML parsing error: ${err.message}`);
              reject(err);
              return;
            }
  
            try {
              const makes =
                result?.Response?.Results?.[0]?.AllVehicleMakes || [];
              resolve(makes);
            } catch (parseError) {
              this.logger.error(
                `Error extracting makes from XML: ${parseError.message}`,
              );
              reject(parseError);
            }
          });
        });
      } catch (error) {
        this.logger.error(`Failed to fetch all makes: ${error.message}`);
        throw new Error(`Failed to fetch all makes: ${error.message}`);
      }
    }

    private async fetchVehicleTypesForMake(
      makeId: number,
    ): Promise<VehicleTypeXML[]> {
      try {
        const url = `${this.NHTSA_BASE_URL}/vehicles/GetVehicleTypesForMakeId/${makeId}?format=xml`;
        this.logger.debug(`Fetching vehicle types for make ${makeId}`);

        const response = await firstValueFrom(this.httpService.get(url));
        const xmlData = response.data;

        return new Promise((resolve, reject) => {
          parseString(xmlData, (err, result) => {
            if (err) {
              this.logger.error(
                `XML parsing error for make ${makeId}: ${err.message}`,
              );
              reject(err);
              return;
            }

            try {
              const vehicleTypes =
                result?.Response?.Results?.[0]?.VehicleTypesForMakeIds || [];
              resolve(vehicleTypes);
            } catch (parseError) {
              this.logger.error(
                `Error extracting vehicle types from XML for make ${makeId}: ${parseError.message}`,
              );
              reject(parseError);
            }
          });
        });
      } catch (error) {
        this.logger.error(
          `Failed to fetch vehicle types for make ${makeId}: ${error.message}`,
        );
        throw new Error(
          `Failed to fetch vehicle types for make ${makeId}: ${error.message}`,
        );
      }
    }

    private async persistToDatabase(
      data: TransformedMake[],
    ): Promise<void> {
      try {
        this.logger.log('Starting database persistence...');

        for (const make of data) {
          try {
            const dbMake = await this.prisma.make.upsert({
              where: { makeId: parseInt(make.makeId) },
              update: {
                makeName: make.makeName,
              },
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
              `Error persisting make ${make.makeId}: ${error.message}`,
            );
          }
        }

        this.logger.log('Database persistence complete');
      } catch (error) {
        this.logger.error(`Database persistence failed: ${error.message}`);
        throw error;
      }
    }

    async getTransformedData(): Promise<TransformedMake[]> {
      try {
        const makes = await this.prisma.make.findMany({
          include: {
            vehicleTypes: true,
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
          `Failed to retrieve transformed data: ${error.message}`,
        );
        throw error;
      }
    }
  }