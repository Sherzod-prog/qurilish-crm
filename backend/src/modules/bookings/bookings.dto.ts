import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { BookingStatus } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/dto/pagination.dto.js';

export class CreateBookingDto {
  @IsUUID()
  apartmentId: string;

  @IsUUID()
  clientId: string;

  /** Berilmasa kompaniya sozlamasidagi `bookingDays` ishlatiladi */
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @IsOptional()
  @IsString()
  note?: string;

  /** Lid bilan bog'lash (lid "Jarayonda" ga o'tadi) */
  @IsOptional()
  @IsUUID()
  leadId?: string;
}

export class ExtendBookingDto {
  @IsDateString()
  expiresAt: string;
}

export class BookingQueryDto extends PaginationDto {
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @IsOptional()
  @IsUUID()
  projectId?: string;
}
