import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Currency, MovementType, RequestStatus } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/dto/pagination.dto.js';

// ---------- Materiallar ----------
export class CreateMaterialDto {
  @IsString()
  @MinLength(2)
  name: string;

  /** O'lchov birligi: kg, tonna, dona, m3, m2, qop ... */
  @IsString()
  unit: string;

  @IsOptional()
  @IsString()
  code?: string;
}
export class UpdateMaterialDto extends PartialType(CreateMaterialDto) {}

// ---------- Postavshiklar ----------
export class CreateSupplierDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsOptional()
  @IsString()
  inn?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  address?: string;
}
export class UpdateSupplierDto extends PartialType(CreateSupplierDto) {}

// ---------- Omborlar ----------
export class CreateWarehouseDto {
  @IsString()
  name: string;

  /** Obyekt omborxonasi bo'lsa */
  @IsOptional()
  @IsUUID()
  projectId?: string;
}
export class UpdateWarehouseDto extends PartialType(CreateWarehouseDto) {}

// ---------- Kirim / Chiqim ----------
export class MovementItemDto {
  @IsUUID()
  materialId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  quantity: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  unitPrice?: number;
}

export class CreateMovementDto {
  @IsUUID()
  warehouseId: string;

  @IsEnum(MovementType)
  type: MovementType;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => MovementItemDto)
  items: MovementItemDto[];

  /** Kirimda: postavshik */
  @IsOptional()
  @IsUUID()
  supplierId?: string;

  @IsOptional()
  @IsEnum(Currency)
  currency?: Currency;

  /** Chiqimda: qaysi obyektga */
  @IsOptional()
  @IsUUID()
  projectId?: string;

  /** Smeta limitidan oshishga ruxsat (faqat direktor) */
  @IsOptional()
  @IsBoolean()
  overrideLimit?: boolean;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class MovementQueryDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @IsOptional()
  @IsUUID()
  materialId?: string;

  @IsOptional()
  @IsUUID()
  supplierId?: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsEnum(MovementType)
  type?: MovementType;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}

// ---------- Prorab zayavkalari ----------
export class RequestItemDto {
  @IsUUID()
  materialId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity: number;
}

export class CreateRequestDto {
  @IsUUID()
  projectId: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => RequestItemDto)
  items: RequestItemDto[];

  @IsOptional()
  @IsString()
  note?: string;
}

export class ReviewRequestDto {
  @IsEnum([RequestStatus.APPROVED, RequestStatus.REJECTED])
  status: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  note?: string;
}

export class IssueRequestDto {
  /** Qaysi ombordan beriladi */
  @IsUUID()
  warehouseId: string;
}

export class RequestQueryDto extends PaginationDto {
  @IsOptional()
  @IsEnum(RequestStatus)
  status?: RequestStatus;

  @IsOptional()
  @IsUUID()
  projectId?: string;
}

// ---------- Smeta ----------
export class CreateEstimateDto {
  @IsUUID()
  projectId: string;

  @IsOptional()
  @IsUUID()
  floorId?: string;

  @IsUUID()
  materialId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  unitPrice?: number;
}

export class UpdateEstimateDto {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  unitPrice?: number;
}

export class ReconciliationQueryDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
