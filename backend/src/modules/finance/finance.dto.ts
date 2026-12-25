import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';
import {
  AccountType,
  Currency,
  ScheduleStatus,
  TransactionType,
} from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/dto/pagination.dto.js';

// ---------- Kassa / Bank schetlari ----------
export class CreateAccountDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsEnum(AccountType)
  type: AccountType;

  @IsEnum(Currency)
  currency: Currency;
}

export class UpdateAccountDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

// ---------- Moddalar ----------
export class CreateCategoryDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsEnum(TransactionType)
  type: TransactionType;

  /** Xonadon sotuvi moddasi: kirimda mijoz va shartnoma tanlash majburiy (faqat INCOME) */
  @IsOptional()
  @IsBoolean()
  isContractPayment?: boolean;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}

// ---------- Tranzaksiyalar ----------
export class CreateTransactionDto {
  @IsUUID()
  accountId: string;

  @IsEnum(TransactionType)
  type: TransactionType;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount: number;

  @IsOptional()
  @IsDateString()
  date?: string;

  /** Xarajat / daromad moddasi */
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  /** Mijoz to'lovi (faqat INCOME) — rassrochka grafigiga avtomatik taqsimlanadi */
  @IsOptional()
  @IsUUID()
  contractId?: string;

  /** Postavshikka to'lov (EXPENSE) */
  @IsOptional()
  @IsUUID()
  supplierId?: string;

  /** Pudratchiga to'lov (EXPENSE) */
  @IsOptional()
  @IsUUID()
  contractorId?: string;

  /** Qaysi bajarilgan ish akti uchun to'lov */
  @IsOptional()
  @IsUUID()
  workActId?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class TransferDto {
  @IsUUID()
  fromAccountId: string;

  @IsUUID()
  toAccountId: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount: number;

  /** Valyutalar farq qilsa: 1 USD = ? UZS. Bo'lmasa — bugungi kurs jadvaldan olinadi */
  @IsOptional()
  @IsNumber()
  @IsPositive()
  exchangeRate?: number;

  @IsOptional()
  @IsString()
  description?: string;
}

export class TransactionQueryDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  accountId?: string;

  @IsOptional()
  @IsEnum(AccountType)
  accountType?: AccountType;

  @IsOptional()
  @IsEnum(TransactionType)
  type?: TransactionType;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsUUID()
  contractId?: string;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  includeCancelled?: boolean;
}

export class PeriodQueryDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}

export class ScheduleQueryDto extends PaginationDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @IsEnum(ScheduleStatus)
  status?: ScheduleStatus;
}

export class CancelTransactionDto {
  @IsString()
  @MinLength(3)
  reason: string;
}

// ---------- Dollar kursi ----------
export class SetExchangeRateDto {
  /** Kurs sanasi (YYYY-MM-DD) */
  @IsDateString({ strict: true })
  date: string;

  /** 1 USD = ? so'm */
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  rate: number;
}

export class RateOnQueryDto {
  /** Qaysi sana uchun (YYYY-MM-DD yoki ISO). Bo'lmasa — bugun */
  @IsOptional()
  @IsDateString()
  date?: string;
}
