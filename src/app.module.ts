import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { IngestionModule } from './ingestion/ingestion.module';

@Module({
  imports: [PrismaModule, IngestionModule],
})
export class AppModule {}
