import { PartialType } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CompanyStatus, Currency } from '../../generated/prisma/enums.js';

export class DirectorAccountDto {
  @IsString()
  fullName: string;

  @IsString()
  @MinLength(3)
  login: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsOptional()
  @IsString()
  phone?: string;
}

export class CreateCompanyDto {
  @IsString()
  @MinLength(2)
  name: string;

  /** STIR (INN) */
  @IsOptional()
  @IsString()
  @Length(9, 9)
  inn?: string;

  @IsOptional()
  @IsString()
  directorName?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsEnum(Currency)
  currency?: Currency;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  bookingDays?: number;

  @IsOptional()
  @IsString()
  telegramChatId?: string;

  /** Kompaniya bilan birga direktor akkauntini yaratish (ixtiyoriy) */
  @IsOptional()
  @ValidateNested()
  @Type(() => DirectorAccountDto)
  director?: DirectorAccountDto;
}

export class UpdateCompanyDto extends PartialType(CreateCompanyDto) {
  @IsOptional()
  @IsEnum(CompanyStatus)
  status?: CompanyStatus;
}
