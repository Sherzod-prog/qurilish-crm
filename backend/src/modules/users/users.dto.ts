import { OmitType, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';
import { Role } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/dto/pagination.dto.js';

export class CreateUserDto {
  @IsString()
  @MinLength(2)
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

  @IsEnum(Role)
  role: Role;

  @IsOptional()
  @IsString()
  telegramChatId?: string;

  /** Faqat SuperAdmin uchun: xodim qaysi kompaniyaga biriktiriladi */
  @IsOptional()
  @IsUUID()
  companyId?: string;
}

export class UpdateUserDto extends PartialType(
  OmitType(CreateUserDto, ['login', 'companyId'] as const),
) {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UserQueryDto extends PaginationDto {
  @IsOptional()
  @IsEnum(Role)
  role?: Role;
}
