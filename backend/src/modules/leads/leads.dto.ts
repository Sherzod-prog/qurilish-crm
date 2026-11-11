import { OmitType, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { LeadSource, LeadStatus, TaskStatus } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/dto/pagination.dto.js';
import { PHONE_RE } from '../clients/clients.dto.js';

export class CreateLeadDto {
  @IsString()
  @MinLength(2)
  fullName: string;

  @Matches(PHONE_RE, { message: "Telefon raqam formati noto'g'ri" })
  phone: string;

  @IsOptional()
  @IsEnum(LeadSource)
  source?: LeadSource;

  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsUUID()
  apartmentId?: string;

  @IsOptional()
  @IsUUID()
  assignedToId?: string;

  @IsOptional()
  @IsString()
  lastComment?: string;

  @IsOptional()
  @IsDateString()
  nextContactAt?: string;
}

export class UpdateLeadDto extends PartialType(CreateLeadDto) {
  @IsOptional()
  @IsString()
  rejectReason?: string;
}

/** Kanban doskada kartochkani boshqa ustunga / joyga sudrab o'tkazish */
export class MoveLeadDto {
  @IsEnum(LeadStatus)
  status: LeadStatus;

  @IsInt()
  @Min(0)
  position: number;

  @IsOptional()
  @IsString()
  rejectReason?: string;
}

export class LeadQueryDto extends PaginationDto {
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @IsOptional()
  @IsEnum(LeadSource)
  source?: LeadSource;

  @IsOptional()
  @IsUUID()
  assignedToId?: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;
}

export class ImportLeadItemDto extends OmitType(CreateLeadDto, ['status'] as const) {}

/** Exceldan import: frontend faylni o'qib JSON qatorlar sifatida yuboradi */
export class ImportLeadsDto {
  @IsArray()
  @ArrayMaxSize(5000)
  @ValidateNested({ each: true })
  @Type(() => ImportLeadItemDto)
  items: ImportLeadItemDto[];

  /** Menejerlarga avtomatik (eng kam yuklangan) taqsimlash */
  @IsOptional()
  autoAssign?: boolean;
}

/** Facebook/Instagram Lead Ads, Telegram bot va sayt formalari uchun webhook */
export class WebhookLeadDto {
  @IsUUID()
  companyId: string;

  @IsString()
  fullName: string;

  @IsString()
  phone: string;

  @IsOptional()
  @IsEnum(LeadSource)
  source?: LeadSource;

  @IsOptional()
  @IsString()
  externalId?: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsString()
  comment?: string;
}

export class CreateLeadTaskDto {
  @IsString()
  @MinLength(1)
  note: string;

  @IsOptional()
  @IsDateString()
  dueAt?: string;
}

export class UpdateLeadTaskDto {
  @IsEnum(TaskStatus)
  status: TaskStatus;
}
