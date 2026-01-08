import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('GraphQL (e2e)', () => {
  let app: INestApplication;
  let prismaService: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    prismaService = moduleFixture.get<PrismaService>(PrismaService);

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await prismaService.vehicleType.deleteMany();
    await prismaService.make.deleteMany();
  });

  describe('makes query', () => {
    it('should return all makes with vehicle types', async () => {
      await prismaService.make.upsert({
        where: { makeId: 440 },
        update: {
          makeName: 'FORD',
        },
        create: {
          makeId: 440,
          makeName: 'FORD',
          vehicleTypes: {
            create: [
              {
                vehicleTypeId: 2,
                vehicleTypeName: 'Passenger Car',
              },
              {
                vehicleTypeId: 7,
                vehicleTypeName: 'Multipurpose Passenger Vehicle (MPV)',
              },
            ],
          },
        },
      });

      const query = `
        query {
          makes {
            makeId
            makeName
            vehicleTypes {
              typeId
              typeName
            }
          }
        }
      `;

      const response = await request(app.getHttpServer())
        .post('/graphql')
        .send({ query })
        .expect(200);

      expect(response.body.data).toBeDefined();
      expect(response.body.data.makes).toBeDefined();
      expect(Array.isArray(response.body.data.makes)).toBe(true);
      expect(response.body.data.makes.length).toBeGreaterThan(0);
      expect(response.body.data.makes[0]).toHaveProperty('makeId');
      expect(response.body.data.makes[0]).toHaveProperty('makeName');
      expect(response.body.data.makes[0]).toHaveProperty('vehicleTypes');
    });

    it('should return empty array when no makes exist', async () => {
      const query = `
        query {
          makes {
            makeId
            makeName
            vehicleTypes {
              typeId
              typeName
            }
          }
        }
      `;

      const response = await request(app.getHttpServer())
        .post('/graphql')
        .send({ query })
        .expect(200);

      expect(response.body.data.makes).toEqual([]);
    });
  });

  describe('make query', () => {
    it('should return a specific make by ID', async () => {
      await prismaService.make.upsert({
        where: { makeId: 440 },
        update: {
          makeName: 'FORD',
        },
        create: {
          makeId: 440,
          makeName: 'FORD',
          vehicleTypes: {
            create: [
              {
                vehicleTypeId: 2,
                vehicleTypeName: 'Passenger Car',
              },
            ],
          },
        },
      });

      const query = `
        query {
          make(makeId: "440") {
            makeId
            makeName
            vehicleTypes {
              typeId
              typeName
            }
          }
        }
      `;

      const response = await request(app.getHttpServer())
        .post('/graphql')
        .send({ query })
        .expect(200);

      expect(response.body.data.make).toBeDefined();
      expect(response.body.data.make.makeId).toBe('440');
      expect(response.body.data.make.makeName).toBe('FORD');
      expect(response.body.data.make.vehicleTypes).toHaveLength(1);
    });

    it('should return null for non-existent make', async () => {
      const query = `
        query {
          make(makeId: "999") {
            makeId
            makeName
          }
        }
      `;

      const response = await request(app.getHttpServer())
        .post('/graphql')
        .send({ query })
        .expect(200);

      expect(response.body.data.make).toBeNull();
    });
  });

  describe('searchMakes query', () => {
    it('should return makes matching search term', async () => {
      await prismaService.make.upsert({
        where: { makeId: 440 },
        update: {
          makeName: 'FORD',
        },
        create: {
          makeId: 440,
          makeName: 'FORD',
          vehicleTypes: {
            create: [
              {
                vehicleTypeId: 2,
                vehicleTypeName: 'Passenger Car',
              },
            ],
          },
        },
      });

      await prismaService.make.upsert({
        where: { makeId: 441 },
        update: {
          makeName: 'CHEVROLET',
        },
        create: {
          makeId: 441,
          makeName: 'CHEVROLET',
        },
      });

      const query = `
        query {
          searchMakes(searchTerm: "ford") {
            makeId
            makeName
            vehicleTypes {
              typeId
              typeName
            }
          }
        }
      `;

      const response = await request(app.getHttpServer())
        .post('/graphql')
        .send({ query })
        .expect(200);

      expect(response.body.data.searchMakes).toBeDefined();
      expect(Array.isArray(response.body.data.searchMakes)).toBe(true);
      expect(response.body.data.searchMakes.length).toBeGreaterThan(0);
      expect(
        response.body.data.searchMakes[0].makeName.toLowerCase(),
      ).toContain('ford');
    });
  });
});

