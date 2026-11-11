import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentTenant } from '../../common/decorators/current-user.decorator.js';
import { R, Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationDto } from '../../common/dto/pagination.dto.js';
import { Tenant } from '../../common/tenant.js';
import { Role } from '../../generated/prisma/enums.js';
import { CreateCompanyDto, UpdateCompanyDto } from './companies.dto.js';
import { CompaniesService } from './companies.service.js';

@ApiTags('Kompaniyalar (SuperAdmin)')
@ApiBearerAuth()
@Controller('companies')
export class CompaniesController {
  constructor(private readonly service: CompaniesService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN)
  create(@Body() dto: CreateCompanyDto) {
    return this.service.create(dto);
  }

  @Get()
  @Roles(Role.SUPER_ADMIN)
  findAll(@Query() q: PaginationDto) {
    return this.service.findAll(q);
  }

  @Get(':id')
  @Roles(...R.DIRECTOR)
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.findOne(id, t);
  }

  @Patch(':id')
  @Roles(...R.DIRECTOR)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompanyDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.update(id, dto, t);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
