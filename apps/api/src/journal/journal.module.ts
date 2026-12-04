import { Module } from '@nestjs/common';
import { JournalController } from './journal.controller.js';
import { JournalRepository } from './journal.repository.js';
import { JournalService } from './journal.service.js';
import { PrismaJournalRepository } from './prisma-journal.repository.js';

@Module({
  controllers: [JournalController],
  providers: [JournalService, { provide: JournalRepository, useClass: PrismaJournalRepository }],
})
export class JournalModule {}
