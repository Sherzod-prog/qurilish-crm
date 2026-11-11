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
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentTenant } from '../../common/decorators/current-user.decorator.js';
import { R, Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationDto } from '../../common/dto/pagination.dto.js';
import { Tenant } from '../../common/tenant.js';
import {
  ApartmentQueryDto,
  BulkPriceDto,
  CreateApartmentDto,
  CreateBlockDto,
  CreateProjectDto,
  UpdateApartmentDto,
  UpdateBlockDto,
  UpdateProjectDto,
} from './projects.dto.js';
import { ProjectsService } from './projects.service.js';

@ApiTags('Obyektlar: Loyihalar')
@ApiBearerAuth()
@Controller('projects')
export class ProjectsController {
  constructor(private readonly service: ProjectsService) {}

  @Post()
  @Roles(...R.DIRECTOR)
  create(@Body() dto: CreateProjectDto, @CurrentTenant() t: Tenant) {
    return this.service.createProject(dto, t);
  }

  @Get()
  findAll(@Query() q: PaginationDto, @CurrentTenant() t: Tenant) {
    return this.service.findProjects(q, t);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.findProject(id, t);
  }

  /** Interaktiv shaxmatka */
  @Get(':id/chessboard')
  @ApiQuery({ name: 'blockId', required: false })
  chessboard(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentTenant() t: Tenant,
    @Query('blockId', new ParseUUIDPipe({ optional: true })) blockId?: string,
  ) {
    return this.service.chessboard(id, t, blockId);
  }

  @Patch(':id')
  @Roles(...R.DIRECTOR)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.updateProject(id, dto, t);
  }

  @Delete(':id')
  @Roles(...R.DIRECTOR)
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.removeProject(id, t);
  }
}

@ApiTags('Obyektlar: Bloklar')
@ApiBearerAuth()
@Controller('blocks')
export class BlocksController {
  constructor(private readonly service: ProjectsService) {}

  /** Blok yaratish (qavatlar avtomatik, xonadonlar — `generate` berilsa) */
  @Post()
  @Roles(...R.DIRECTOR)
  create(@Body() dto: CreateBlockDto, @CurrentTenant() t: Tenant) {
    return this.service.createBlock(dto, t);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.findBlock(id, t);
  }

  @Patch(':id')
  @Roles(...R.DIRECTOR)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBlockDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.updateBlock(id, dto, t);
  }

  /** M2 narxini ommaviy yangilash */
  @Patch(':id/price')
  @Roles(...R.SALES_HEAD)
  bulkPrice(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BulkPriceDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.bulkPrice(id, dto, t);
  }

  @Delete(':id')
  @Roles(...R.DIRECTOR)
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.removeBlock(id, t);
  }
}

@ApiTags('Obyektlar: Xonadonlar')
@ApiBearerAuth()
@Controller('apartments')
export class ApartmentsController {
  constructor(private readonly service: ProjectsService) {}

  @Post()
  @Roles(...R.DIRECTOR)
  create(@Body() dto: CreateApartmentDto, @CurrentTenant() t: Tenant) {
    return this.service.createApartment(dto, t);
  }

  @Get()
  findAll(@Query() q: ApartmentQueryDto, @CurrentTenant() t: Tenant) {
    return this.service.findApartments(q, t);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.findApartment(id, t);
  }

  @Patch(':id')
  @Roles(...R.SALES_HEAD)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateApartmentDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.updateApartment(id, dto, t);
  }

  @Delete(':id')
  @Roles(...R.DIRECTOR)
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.removeApartment(id, t);
  }
}
