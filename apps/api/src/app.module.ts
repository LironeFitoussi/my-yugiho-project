import { Module } from '@nestjs/common';
import { CollectionModule } from './collection/collection.module.js';
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [CollectionModule],
  controllers: [HealthController],
})
export class AppModule {}
