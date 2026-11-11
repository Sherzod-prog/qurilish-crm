import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentTenant } from '../../common/decorators/current-user.decorator.js';
import { R, Roles } from '../../common/decorators/roles.decorator.js';
import { Tenant } from '../../common/tenant.js';
import { ContractDocumentService } from './contract-document.service.js';
import {
  CalculateDto,
  CancelContractDto,
  ContractQueryDto,
  CreateContractDto,
} from './contracts.dto.js';
import { ContractsService } from './contracts.service.js';

@ApiTags('Savdo: Shartnomalar')
@ApiBearerAuth()
@Roles(...R.SALES_AND_FINANCE)
@Controller('contracts')
export class ContractsController {
  constructor(
    private readonly service: ContractsService,
    private readonly documents: ContractDocumentService,
  ) {}

  /** Rassrochka kalkulyatori (bazaga yozmaydi) */
  @Post('calculate')
  @HttpCode(200)
  calculate(@Body() dto: CalculateDto, @CurrentTenant() t: Tenant) {
    return this.service.calculate(dto, t);
  }

  @Post()
  @Roles(...R.SALES)
  create(@Body() dto: CreateContractDto, @CurrentTenant() t: Tenant) {
    return this.service.create(dto, t);
  }

  @Get()
  findAll(@Query() q: ContractQueryDto, @CurrentTenant() t: Tenant) {
    return this.service.findAll(q, t);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.findOne(id, t);
  }

  @Patch(':id/cancel')
  @Roles(...R.DIRECTOR)
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelContractDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.cancel(id, dto.reason, t);
  }

  /** Shartnoma .docx faylini generatsiya qilib, yuklab olish havolasini qaytaradi */
  @Post(':id/document')
  async generateDocument(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    const { url, fileName } = await this.documents.generate(id, t);
    return { url, fileName };
  }

  /** Shartnoma .docx faylini yuklab olish (har safar yangi ma'lumotlar bilan) */
  @Get(':id/document')
  @ApiProduces('application/vnd.openxmlformats-officedocument.wordprocessingml.document')
  async download(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentTenant() t: Tenant,
    @Res() res: Response,
  ) {
    const { buffer, fileName } = await this.documents.generate(id, t);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    );
    res.send(buffer);
  }
}
