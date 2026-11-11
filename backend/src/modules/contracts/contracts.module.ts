import { Module } from '@nestjs/common';
import { ContractDocumentService } from './contract-document.service.js';
import { ContractsController } from './contracts.controller.js';
import { ContractsService } from './contracts.service.js';

@Module({
  controllers: [ContractsController],
  providers: [ContractsService, ContractDocumentService],
  exports: [ContractsService],
})
export class ContractsModule {}
