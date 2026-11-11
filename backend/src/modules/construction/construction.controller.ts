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
  CreateContractorDto,
  CreateWorkActDto,
  UpdateContractorDto,
  UpdateWorkActDto,
  WorkActQueryDto,
} from './construction.dto.js';
import { ConstructionService } from './construction.service.js';

@ApiTags('Qurilish: Pudratchilar va Forma-2')
@ApiBearerAuth()
@Roles(...R.CONSTRUCTION, Role.CASHIER)
@Controller('construction')
export class ConstructionController {
  constructor(private readonly service: ConstructionService) {}

  @Post('contractors')
  @Roles(...R.DIRECTOR)
  createContractor(@Body() dto: CreateContractorDto, @CurrentTenant() t: Tenant) {
    return this.service.createContractor(dto, t);
  }

  @Get('contractors')
  findContractors(@Query() q: PaginationDto, @CurrentTenant() t: Tenant) {
    return this.service.findContractors(q, t);
  }

  @Get('contractors/:id/balance')
  contractorBalance(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.contractorBalance(id, t);
  }

  @Patch('contractors/:id')
  @Roles(...R.DIRECTOR)
  updateContractor(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateContractorDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.updateContractor(id, dto, t);
  }

  @Post('work-acts')
  @Roles(Role.DIRECTOR, Role.FOREMAN)
  createWorkAct(@Body() dto: CreateWorkActDto, @CurrentTenant() t: Tenant) {
    return this.service.createWorkAct(dto, t);
  }

  @Get('work-acts')
  findWorkActs(@Query() q: WorkActQueryDto, @CurrentTenant() t: Tenant) {
    return this.service.findWorkActs(q, t);
  }

  @Patch('work-acts/:id')
  @Roles(Role.DIRECTOR, Role.FOREMAN)
  updateWorkAct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWorkActDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.updateWorkAct(id, dto, t);
  }

  @Patch('work-acts/:id/approve')
  @Roles(...R.DIRECTOR)
  approveWorkAct(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.approveWorkAct(id, t);
  }

  @Delete('work-acts/:id')
  @Roles(Role.DIRECTOR, Role.FOREMAN)
  removeWorkAct(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.removeWorkAct(id, t);
  }
}
