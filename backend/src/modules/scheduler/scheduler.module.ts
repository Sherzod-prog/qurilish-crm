import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module.js';
import { DashboardModule } from '../dashboard/dashboard.module.js';
import { SchedulerService } from './scheduler.service.js';

@Module({
  imports: [BookingsModule, DashboardModule],
  providers: [SchedulerService],
})
export class SchedulerModule {}
