import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { RolesGuard } from './common/guards/roles.guard.js';
import { AuditInterceptor } from './common/interceptors/audit.interceptor.js';
import { HealthController } from './health.controller.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BookingsModule } from './modules/bookings/bookings.module.js';
import { ClientsModule } from './modules/clients/clients.module.js';
import { CompaniesModule } from './modules/companies/companies.module.js';
import { ConstructionModule } from './modules/construction/construction.module.js';
import { ContractsModule } from './modules/contracts/contracts.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { FinanceModule } from './modules/finance/finance.module.js';
import { LeadsModule } from './modules/leads/leads.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { ProjectsModule } from './modules/projects/projects.module.js';
import { SchedulerModule } from './modules/scheduler/scheduler.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { WarehouseModule } from './modules/warehouse/warehouse.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    PrismaModule,
    NotificationsModule,
    // 1-bosqich: SuperAdmin, kompaniyalar, foydalanuvchilar
    AuthModule,
    CompaniesModule,
    UsersModule,
    AuditModule,
    // 2-bosqich: Obyektlar, shaxmatka, CRM, savdo
    ProjectsModule,
    ClientsModule,
    LeadsModule,
    BookingsModule,
    ContractsModule,
    // 3-bosqich: Moliya, ombor, qurilish, hisobotlar
    FinanceModule,
    WarehouseModule,
    ConstructionModule,
    DashboardModule,
    SchedulerModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule {}
