import { Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentTenant } from '../../common/decorators/current-user.decorator.js';
import { R, Roles } from '../../common/decorators/roles.decorator.js';
import { Tenant } from '../../common/tenant.js';
import { Role } from '../../generated/prisma/enums.js';
import { DashboardService } from './dashboard.service.js';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  /** SuperAdmin: barcha kompaniyalar bo'yicha */
  @Get('admin')
  @Roles(Role.SUPER_ADMIN)
  admin() {
    return this.service.admin();
  }

  /** Kompaniya CEO dashboardi */
  @Get()
  @Roles(...R.FINANCE, Role.SALES_HEAD)
  company(@CurrentTenant() t: Tenant) {
    return this.service.company(t);
  }

  /** Kunlik svodka matnini ko'rish */
  @Get('daily-report')
  @Roles(...R.DIRECTOR)
  async dailyReport(@CurrentTenant() t: Tenant) {
    return { text: await this.service.dailyReportText(t.requiredCompanyId) };
  }

  /** Kunlik svodkani hoziroq rahbarning Telegramiga yuborish */
  @Post('daily-report/send')
  @Roles(...R.DIRECTOR)
  sendDailyReport(@CurrentTenant() t: Tenant) {
    return this.service.sendDailyReport(t.requiredCompanyId);
  }
}
