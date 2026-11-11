import {
  Body,
  Controller,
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
import { Tenant } from '../../common/tenant.js';
import { BookingQueryDto, CreateBookingDto, ExtendBookingDto } from './bookings.dto.js';
import { BookingsService } from './bookings.service.js';

@ApiTags('Savdo: Bronlar')
@ApiBearerAuth()
@Roles(...R.SALES)
@Controller('bookings')
export class BookingsController {
  constructor(private readonly service: BookingsService) {}

  @Post()
  create(@Body() dto: CreateBookingDto, @CurrentTenant() t: Tenant) {
    return this.service.create(dto, t);
  }

  @Get()
  findAll(@Query() q: BookingQueryDto, @CurrentTenant() t: Tenant) {
    return this.service.findAll(q, t);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.findOne(id, t);
  }

  @Patch(':id/extend')
  extend(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ExtendBookingDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.extend(id, dto.expiresAt, t);
  }

  @Patch(':id/cancel')
  cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.cancel(id, t);
  }
}
