import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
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
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ApartmentStatus, ProjectStatus } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/dto/pagination.dto.js';

// ---------- Loyiha (JK) ----------
export class CreateProjectDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(ProjectStatus)
  status?: ProjectStatus;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class UpdateProjectDto extends PartialType(CreateProjectDto) {}

// ---------- Blok ----------
/** Blok yaratilganda xonadonlarni avtomatik generatsiya qilish parametrlari */
export class GenerateApartmentsDto {
  /** Har bir podyezd, har bir qavatdagi xonadonlar soni */
  @IsInt()
  @Min(1)
  @Max(30)
  perFloor: number;

  /** Xonadonlar qaysi qavatdan boshlanadi (1-qavat tijorat bo'lsa — 2) */
  @IsOptional()
  @IsInt()
  @Min(1)
  startFloor?: number;

  @IsInt()
  @Min(1)
  rooms: number;

  @IsNumber()
  @IsPositive()
  area: number;

  @IsNumber()
  @IsPositive()
  pricePerM2: number;

  /** Bir qavatda bir nechta turli o'lchamdagi uylar bo'lsa */
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ApartmentLayoutDto)
  layouts?: ApartmentLayoutDto[];
}

export class ApartmentLayoutDto {
  @IsInt()
  @Min(1)
  @Max(10)
  rooms: number;

  @IsNumber()
  @IsPositive()
  area: number;

  @IsNumber()
  @IsPositive()
  pricePerM2: number;

  @IsInt()
  @Min(1)
  @Max(30)
  quantity: number;
}

export class CreateBlockDto {
  @IsUUID()
  projectId: string;

  @IsString()
  name: string;

  @IsInt()
  @Min(1)
  @Max(100)
  floorsCount: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  entrancesCount?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => GenerateApartmentsDto)
  generate?: GenerateApartmentsDto;
}

export class UpdateBlockDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  floorsCount?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  entrancesCount?: number;
}

export class BulkPriceDto {
  @IsNumber()
  @IsPositive()
  pricePerM2: number;

  @IsOptional()
  @IsInt()
  floorFrom?: number;

  @IsOptional()
  @IsInt()
  floorTo?: number;

  @IsOptional()
  @IsInt()
  rooms?: number;
}

// ---------- Xonadon ----------
export class CreateApartmentDto {
  @IsUUID()
  blockId: string;

  /** Qavat raqami */
  @IsInt()
  floor: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  entrance?: number;

  @IsString()
  number: string;

  @IsInt()
  @Min(0)
  rooms: number;

  @IsNumber()
  @IsPositive()
  area: number;

  @IsNumber()
  @IsPositive()
  pricePerM2: number;
}

export class UpdateApartmentDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  rooms?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  area?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  pricePerM2?: number;

  /** Faqat FREE <-> NOT_FOR_SALE qo'lda o'zgartiriladi. Bron/sotuv — tegishli modul orqali. */
  @IsOptional()
  @IsEnum(ApartmentStatus)
  status?: ApartmentStatus;
}

export class ApartmentQueryDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsUUID()
  blockId?: string;

  @IsOptional()
  @IsEnum(ApartmentStatus)
  status?: ApartmentStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  rooms?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  floor?: number;
}
