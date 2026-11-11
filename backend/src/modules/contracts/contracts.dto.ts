import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { ContractStatus } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/dto/pagination.dto.js';

/** Rassrochka kalkulyatori (shartnomasiz, faqat hisob-kitob) */
export class CalculateDto {
  @IsUUID()
  apartmentId: string;

  /** Kelishilgan m2 narxi (berilmasa xonadon narxi olinadi) */
  @IsOptional()
  @IsNumber()
  @IsPositive()
  pricePerM2?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  discountPercent?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  discountAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  downPayment?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  downPaymentPercent?: number;

  @IsInt()
  @Min(0)
  @Max(240)
  months: number;

  @IsOptional()
  @IsDateString()
  signedAt?: string;

  @IsOptional()
  @IsDateString()
  firstPaymentDate?: string;
}

export class CreateContractDto extends CalculateDto {
  @IsUUID()
  clientId: string;

  /** Berilmasa avtomatik: YYYY-0001 */
  @IsOptional()
  @IsString()
  number?: string;

  @IsOptional()
  @IsUUID()
  leadId?: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class ContractQueryDto extends PaginationDto {
  @IsOptional()
  @IsEnum(ContractStatus)
  status?: ContractStatus;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsUUID()
  clientId?: string;
}

export class CancelContractDto {
  @IsString()
  reason: string;
}
