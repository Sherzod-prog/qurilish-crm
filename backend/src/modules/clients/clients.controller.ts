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
import { CreateClientDto, UpdateClientDto } from './clients.dto.js';
import { ClientsService } from './clients.service.js';

@ApiTags('CRM: Mijozlar')
@ApiBearerAuth()
@Roles(...R.SALES_AND_FINANCE)
@Controller('clients')
export class ClientsController {
  constructor(private readonly service: ClientsService) {}

  @Post()
  @Roles(...R.SALES)
  create(@Body() dto: CreateClientDto, @CurrentTenant() t: Tenant) {
    return this.service.create(dto, t);
  }

  @Get()
  findAll(@Query() q: PaginationDto, @CurrentTenant() t: Tenant) {
    return this.service.findAll(q, t);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.findOne(id, t);
  }

  @Patch(':id')
  @Roles(...R.SALES)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClientDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.update(id, dto, t);
  }

  @Delete(':id')
  @Roles(...R.SALES_HEAD)
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.remove(id, t);
  }
}
