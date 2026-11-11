import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';
import { CurrentTenant } from '../../common/decorators/current-user.decorator.js';
import { R, Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationDto, paged, paginate } from '../../common/dto/pagination.dto.js';
import { Tenant } from '../../common/tenant.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export class AuditQueryDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  userId?: string;

  /** Modul: leads, contracts, finance ... */
  @IsOptional()
  @IsString()
  entity?: string;

  @IsOptional()
  @IsString()
  entityId?: string;

  @IsOptional()
  @IsString()
  action?: string;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}

@ApiTags('Audit (Harakatlar tarixi)')
@ApiBearerAuth()
@Roles(...R.DIRECTOR)
@Controller('audit')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async findAll(@Query() q: AuditQueryDto, @CurrentTenant() t: Tenant) {
    const p = paginate(q);
    const where: Prisma.AuditLogWhereInput = {
      ...t.scope,
      ...(q.userId && { userId: q.userId }),
      ...(q.entity && { entity: q.entity }),
      ...(q.entityId && { entityId: q.entityId }),
      ...(q.action && { action: q.action }),
      ...((q.from || q.to) && {
        createdAt: { ...(q.from && { gte: new Date(q.from) }), ...(q.to && { lte: new Date(q.to) }) },
      }),
      ...(q.search && { path: { contains: q.search, mode: 'insensitive' } }),
    };
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { fullName: true, role: true } } },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return paged(items, total, p);
  }
}
