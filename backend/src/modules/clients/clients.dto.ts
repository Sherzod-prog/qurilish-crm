import { PartialType } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, Matches, MinLength } from 'class-validator';

export const PHONE_RE = /^\+?\d{9,15}$/;

export class CreateClientDto {
  @IsString()
  @MinLength(3)
  fullName: string;

  @Matches(PHONE_RE, { message: "Telefon raqam formati noto'g'ri (masalan: +998901234567)" })
  phone: string;

  @IsOptional()
  @Matches(PHONE_RE)
  extraPhone?: string;

  /** Pasport seriya va raqami: AA1234567 */
  @IsOptional()
  @IsString()
  passportSeries?: string;

  /** Kim tomonidan va qachon berilgan */
  @IsOptional()
  @IsString()
  passportIssued?: string;

  @IsOptional()
  @Matches(/^\d{14}$/, { message: "JSHSHIR (PINFL) 14 ta raqamdan iborat bo'lishi kerak" })
  pinfl?: string;

  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @IsOptional()
  @IsString()
  address?: string;
}

export class UpdateClientDto extends PartialType(CreateClientDto) {}
