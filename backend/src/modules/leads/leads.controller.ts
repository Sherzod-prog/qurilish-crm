import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { CurrentTenant } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { R, Roles } from '../../common/decorators/roles.decorator.js';
import { Tenant } from '../../common/tenant.js';
import {
  CreateLeadDto,
  CreateLeadTaskDto,
  ImportLeadsDto,
  LeadQueryDto,
  MoveLeadDto,
  UpdateLeadDto,
  UpdateLeadTaskDto,
  WebhookLeadDto,
} from './leads.dto.js';
import { LeadsService } from './leads.service.js';

@ApiTags('CRM: Lidlar (Kanban)')
@ApiBearerAuth()
@Roles(...R.SALES)
@Controller('leads')
export class LeadsController {
  constructor(private readonly service: LeadsService) {}

  @Post()
  create(@Body() dto: CreateLeadDto, @CurrentTenant() t: Tenant) {
    return this.service.create(dto, t);
  }

  @Get()
  findAll(@Query() q: LeadQueryDto, @CurrentTenant() t: Tenant) {
    return this.service.findAll(q, t);
  }

  @Get('kanban')
  kanban(@Query() q: LeadQueryDto, @CurrentTenant() t: Tenant) {
    return this.service.kanban(q, t);
  }

  @Get('kpi')
  @Roles(...R.SALES_HEAD)
  kpi(@CurrentTenant() t: Tenant) {
    return this.service.kpi(t);
  }

  @Post('import')
  @Roles(...R.SALES_HEAD)
  import(@Body() dto: ImportLeadsDto, @CurrentTenant() t: Tenant) {
    return this.service.import(dto, t);
  }

  /** Tashqi manbalar (FB/IG Lead Ads, Telegram bot) uchun. `x-webhook-secret` talab qilinadi. */
  @Public()
  @Post('webhook')
  @ApiHeader({ name: 'x-webhook-secret', required: true })
  webhook(@Body() dto: WebhookLeadDto, @Headers('x-webhook-secret') secret?: string) {
    return this.service.webhook(dto, secret);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.findOne(id, t);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLeadDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.update(id, dto, t);
  }

  @Patch(':id/move')
  move(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveLeadDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.move(id, dto, t);
  }

  @Delete(':id')
  @Roles(...R.SALES_HEAD)
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() t: Tenant) {
    return this.service.remove(id, t);
  }

  @Post(':id/tasks')
  addTask(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateLeadTaskDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.addTask(id, dto, t);
  }

  @Patch(':id/tasks/:taskId')
  updateTask(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: UpdateLeadTaskDto,
    @CurrentTenant() t: Tenant,
  ) {
    return this.service.updateTask(id, taskId, dto.status, t);
  }
}
