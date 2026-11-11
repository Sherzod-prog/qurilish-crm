import { PartialType } from '@nestjs/swagger';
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
import { Currency, WorkActStatus } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/dto/pagination.dto.js';

export class CreateContractorDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  inn?: string;

  /** Brigada (true) yoki pudratchi tashkilot (false) */
  @IsOptional()
  @IsBoolean()
  isBrigade?: boolean;
}
export class UpdateContractorDto extends PartialType(CreateContractorDto) {}

/** Forma-2: bajarilgan ishlar akti */
export class CreateWorkActDto {
  @IsUUID()
  contractorId: string;

  @IsUUID()
  projectId: string;

  /** Ish nomi: "3-qavat g'isht terish" */
  @IsString()
  @MinLength(2)
  title: string;

  /** m2, m3, dona ... */
  @IsString()
  unit: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  volume: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  unitPrice: number;

  @IsOptional()
  @IsEnum(Currency)
  currency?: Currency;

  @IsOptional()
  @IsDateString()
  date?: string;
}
export class UpdateWorkActDto extends PartialType(CreateWorkActDto) {}

export class WorkActQueryDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  contractorId?: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsEnum(WorkActStatus)
  status?: WorkActStatus;
}
