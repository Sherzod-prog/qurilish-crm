import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentTenant } from '../../common/decorators/current-user.decorator.js';
import { R, Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationDto } from '../../common/dto/pagination.dto.js';
import { Tenant } from '../../common/tenant.js';
import { TransactionType } from '../../generated/prisma/enums.js';
import {
  CancelTransactionDto,
  CreateAccountDto,
  CreateCategoryDto,
  CreateTransactionDto,
  PeriodQueryDto,
  RateOnQueryDto,
  ScheduleQueryDto,
  SetExchangeRateDto,
  TransactionQueryDto,
  TransferDto,
  UpdateAccountDto,
  UpdateCategoryDto,
} from './finance.dto.js';
import { FinanceService } from './finance.service.js';

@ApiTags('Moliya va Kassa')
@ApiBearerAuth()
@Roles(...R.FINANCE)
@Controller('finance')
export class FinanceController {
  constructor(private readonly service: FinanceService) {}

  // ---------- Schetlar ----------
  @Post('accounts')
  @Roles(...R.DIRECTOR)
  createAccount(@Body() dto: CreateAccountDto, @CurrentTenant() t: Tenant) {
    return this.service.createAccount(dto, t);
  }

  @Get('accounts')
  findAccounts(@CurrentTenant() t: Tenant) {
    return this.service.findAccounts(t);
  }

  @Patch('accounts/:id')
  @Roles(...R.DIRECTOR)
  updateAccount(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAccountDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.updateAccount(id, dto, t);
  }

  // ---------- Moddalar ----------
  @Post('categories')
  createCategory(@Body() dto: CreateCategoryDto, @CurrentTenant() t: Tenant) {
    return this.service.createCategory(dto, t);
  }

  @Get('categories')
  @ApiQuery({ name: 'type', enum: TransactionType, required: false })
  findCategories(
    @CurrentTenant() t: Tenant,
    @Query('type', new ParseEnumPipe(TransactionType, { optional: true })) type?: TransactionType,
  ) {
    return this.service.findCategories(t, type);
  }

  @Patch('categories/:id')
  updateCategory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.updateCategory(id, dto, t);
  }

  @Delete('categories/:id')
  removeCategory(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.removeCategory(id, t);
  }

  // ---------- Dollar kursi (sana bo'yicha) ----------
  @Get('rates')
  findRates(@Query() q: PaginationDto, @CurrentTenant() t: Tenant) {
    return this.service.findRates(q, t);
  }

  /** Berilgan sanada amal qiluvchi kurs */
  @Get('rates/on')
  rateOn(@Query() q: RateOnQueryDto, @CurrentTenant() t: Tenant) {
    return this.service.rateOn(q, t);
  }

  /** Sanaga kurs belgilash (bor bo'lsa yangilanadi) */
  @Post('rates')
  setRate(@Body() dto: SetExchangeRateDto, @CurrentTenant() t: Tenant) {
    return this.service.setRate(dto, t);
  }

  @Delete('rates/:id')
  @Roles(...R.DIRECTOR)
  removeRate(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.removeRate(id, t);
  }

  // ---------- Tranzaksiyalar ----------
  @Post('transactions')
  createTransaction(@Body() dto: CreateTransactionDto, @CurrentTenant() t: Tenant) {
    return this.service.createTransaction(dto, t);
  }

  @Post('transfer')
  transfer(@Body() dto: TransferDto, @CurrentTenant() t: Tenant) {
    return this.service.transfer(dto, t);
  }

  @Get('transactions')
  findTransactions(@Query() q: TransactionQueryDto, @CurrentTenant() t: Tenant) {
    return this.service.findTransactions(q, t);
  }

  @Patch('transactions/:id/cancel')
  @Roles(...R.DIRECTOR)
  cancelTransaction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelTransactionDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.cancelTransaction(id, dto.reason, t);
  }

  // ---------- Hisobotlar ----------
  @Get('summary')
  summary(@Query() q: PeriodQueryDto, @CurrentTenant() t: Tenant) {
    return this.service.summary(q, t);
  }

  @Get('schedules')
  schedules(@Query() q: ScheduleQueryDto, @CurrentTenant() t: Tenant) {
    return this.service.schedules(q, t);
  }

  @Get('debtors')
  debtors(@Query() q: PaginationDto, @CurrentTenant() t: Tenant) {
    return this.service.debtors(q, t);
  }

  @Post('debtors/:contractId/remind')
  remind(@Param('contractId', ParseUUIDPipe) contractId: string, @CurrentTenant() t: Tenant) {
    return this.service.remindDebtor(contractId, t);
  }
}
