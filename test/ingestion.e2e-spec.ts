import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('IngestionController (e2e)', () => {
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

  describe('/ingestion/start (POST)', () => {
    it(
      'should ingest data from external APIs and persist to database',
      async () => {
        const response = await request(app.getHttpServer())
          .post('/ingestion/start')
          .expect(201)
          .timeout(300000);

        expect(response.body).toHaveProperty('message');
        expect(response.body).toHaveProperty('data');
        expect(Array.isArray(response.body.data)).toBe(true);

        if (response.body.data.length > 0) {
          expect(response.body.data[0]).toHaveProperty('makeId');
          expect(response.body.data[0]).toHaveProperty('makeName');
          expect(response.body.data[0]).toHaveProperty('vehicleTypes');
        }
      },
      300000,
    );
  });

  describe('/ingestion/data (GET)', () => {
    it('should return empty array when no data exists', async () => {
      const response = await request(app.getHttpServer())
        .get('/ingestion/data')
        .expect(200);

      expect(response.body).toEqual([]);
    });

    it('should return transformed data from database', async () => {
      // Clean up existing vehicle types first
      await prismaService.vehicleType.deleteMany({
        where: { make: { makeId: 440 } },
      });

      const make = await prismaService.make.upsert({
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
        include: {
          vehicleTypes: true,
        },
      });

      const response = await request(app.getHttpServer())
        .get('/ingestion/data')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body[0]).toHaveProperty('makeId');
      expect(response.body[0]).toHaveProperty('makeName');
      expect(response.body[0]).toHaveProperty('vehicleTypes');
    });
  });
});

