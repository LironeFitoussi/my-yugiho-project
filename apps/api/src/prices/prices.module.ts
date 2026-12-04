import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { PriceJobs } from './price-jobs.js';
import { PricesController } from './prices.controller.js';
import { PricesService } from './prices.service.js';

@Module({
  imports: [CatalogModule],
  controllers: [PricesController],
  providers: [PricesService, PriceJobs],
  exports: [PricesService],
})
export class PricesModule {}
