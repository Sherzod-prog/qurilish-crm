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
import { Tenant } from '../../common/tenant.js';
import { CreateUserDto, UpdateUserDto, UserQueryDto } from './users.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('Foydalanuvchilar')
@ApiBearerAuth()
@Roles(...R.DIRECTOR)
@Controller('users')
export class UsersController {
  constructor(private readonly service: UsersService) {}

  @Post()
  create(@Body() dto: CreateUserDto, @CurrentTenant() t: Tenant) {
    return this.service.create(dto, t);
  }

  /** Ro'yxat: sotuv boshlig'i ham menejerlarni ko'ra oladi (lid taqsimlash uchun) */
  @Get()
  @Roles(...R.SALES_HEAD)
  findAll(@Query() q: UserQueryDto, @CurrentTenant() t: Tenant) {
    return this.service.findAll(q, t);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.findOne(id, t);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.update(id, dto, t);
  }

  @Delete(':id')
  deactivate(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.deactivate(id, t);
  }
}
