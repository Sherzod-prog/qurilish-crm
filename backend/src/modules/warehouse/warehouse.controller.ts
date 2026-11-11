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
import {
  CreateEstimateDto,
  CreateMaterialDto,
  CreateMovementDto,
  CreateRequestDto,
  CreateSupplierDto,
  CreateWarehouseDto,
  IssueRequestDto,
  MovementQueryDto,
  ReconciliationQueryDto,
  RequestQueryDto,
  ReviewRequestDto,
  UpdateEstimateDto,
  UpdateMaterialDto,
  UpdateSupplierDto,
  UpdateWarehouseDto,
} from './warehouse.dto.js';
import { WarehouseService } from './warehouse.service.js';

@ApiTags('Ombor va Ta’minot')
@ApiBearerAuth()
@Roles(...R.WAREHOUSE)
@Controller('warehouse')
export class WarehouseController {
  constructor(private readonly service: WarehouseService) {}

  // ---------- Materiallar ----------
  @Post('materials')
  createMaterial(@Body() dto: CreateMaterialDto, @CurrentTenant() t: Tenant) {
    return this.service.createMaterial(dto, t);
  }

  @Get('materials')
  @Roles(...R.CONSTRUCTION)
  findMaterials(@Query() q: PaginationDto, @CurrentTenant() t: Tenant) {
    return this.service.findMaterials(q, t);
  }

  @Patch('materials/:id')
  updateMaterial(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMaterialDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.updateMaterial(id, dto, t);
  }

  @Delete('materials/:id')
  removeMaterial(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.removeMaterial(id, t);
  }

  // ---------- Postavshiklar ----------
  @Post('suppliers')
  createSupplier(@Body() dto: CreateSupplierDto, @CurrentTenant() t: Tenant) {
    return this.service.createSupplier(dto, t);
  }

  @Get('suppliers')
  @Roles(Role.DIRECTOR, Role.WAREHOUSE, Role.CASHIER)
  findSuppliers(@Query() q: PaginationDto, @CurrentTenant() t: Tenant) {
    return this.service.findSuppliers(q, t);
  }

  @Patch('suppliers/:id')
  updateSupplier(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSupplierDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.updateSupplier(id, dto, t);
  }

  /** Akt-sverka */
  @Get('suppliers/:id/reconciliation')
  @Roles(Role.DIRECTOR, Role.WAREHOUSE, Role.CASHIER)
  reconciliation(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() q: ReconciliationQueryDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.reconciliation(id, q, t);
  }

  // ---------- Omborlar ----------
  @Post('warehouses')
  createWarehouse(@Body() dto: CreateWarehouseDto, @CurrentTenant() t: Tenant) {
    return this.service.createWarehouse(dto, t);
  }

  @Get('warehouses')
  @Roles(...R.CONSTRUCTION)
  findWarehouses(@CurrentTenant() t: Tenant) {
    return this.service.findWarehouses(t);
  }

  @Patch('warehouses/:id')
  updateWarehouse(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWarehouseDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.updateWarehouse(id, dto, t);
  }

  @Get('warehouses/:id/stock')
  @Roles(...R.CONSTRUCTION)
  stock(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.stock(id, t);
  }

  // ---------- Kirim / Chiqim ----------
  @Post('movements')
  createMovement(@Body() dto: CreateMovementDto, @CurrentTenant() t: Tenant) {
    return this.service.createMovement(dto, t);
  }

  @Get('movements')
  findMovements(@Query() q: MovementQueryDto, @CurrentTenant() t: Tenant) {
    return this.service.findMovements(q, t);
  }

  // ---------- Prorab zayavkalari ----------
  @Post('requests')
  @Roles(...R.CONSTRUCTION)
  createRequest(@Body() dto: CreateRequestDto, @CurrentTenant() t: Tenant) {
    return this.service.createRequest(dto, t);
  }

  @Get('requests')
  @Roles(...R.CONSTRUCTION)
  findRequests(@Query() q: RequestQueryDto, @CurrentTenant() t: Tenant) {
    return this.service.findRequests(q, t);
  }

  @Patch('requests/:id/review')
  reviewRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewRequestDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.reviewRequest(id, dto, t);
  }

  @Post('requests/:id/issue')
  issueRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: IssueRequestDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.issueRequest(id, dto.warehouseId, t);
  }

  // ---------- Smeta ----------
  @Post('estimates')
  @Roles(...R.DIRECTOR)
  createEstimate(@Body() dto: CreateEstimateDto, @CurrentTenant() t: Tenant) {
    return this.service.createEstimate(dto, t);
  }

  @Patch('estimates/:id')
  @Roles(...R.DIRECTOR)
  updateEstimate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEstimateDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.updateEstimate(id, dto, t);
  }

  @Delete('estimates/:id')
  @Roles(...R.DIRECTOR)
  removeEstimate(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.removeEstimate(id, t);
  }

  /** Smeta: reja va fakt */
  @Get('estimates/project/:projectId')
  @Roles(...R.CONSTRUCTION)
  estimateReport(@Param('projectId', ParseUUIDPipe) projectId: string, @CurrentTenant() t: Tenant) {
    return this.service.estimateReport(projectId, t);
  }
}
