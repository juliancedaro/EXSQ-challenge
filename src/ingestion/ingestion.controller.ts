
import { Controller, Post, Get } from '@nestjs/common';
import { IngestionService } from './ingestion.service';
import { TransformedMake } from './interfaces';

@Controller('ingestion')
export class IngestionController {
  constructor(private readonly ingestionService: IngestionService) {}

  @Post('start')
  async startIngestion(): Promise<{ message: string; data: TransformedMake[]}> {
    const data = await this.ingestionService.ingestAllData();
    return {
      message: 'Data ingestion completed successfully',
      data,
    };
  }

  @Get('data')
  async getData(): Promise<TransformedMake[]> {
    return this.ingestionService.getTransformedData();
  }
}