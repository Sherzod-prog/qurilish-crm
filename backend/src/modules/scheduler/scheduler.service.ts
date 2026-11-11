import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  CompanyStatus,
  ContractStatus,
  ScheduleStatus,
} from '../../generated/prisma/enums.js';
import { D, formatDate, formatMoney, startOfDay } from '../../common/utils/money.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { BookingsService } from '../bookings/bookings.service.js';
import { DashboardService } from '../dashboard/dashboard.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';

const TZ = 'Asia/Tashkent';

/** Avtomatlashtirilgan fon vazifalari (Cron) */
@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly bookings: BookingsService,
    private readonly dashboard: DashboardService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Har 10 daqiqada: muddati o'tgan bronlarni bekor qilish */
  @Cron(CronExpression.EVERY_10_MINUTES, { name: 'expire-bookings', waitForCompletion: true })
  async expireBookings() {
    await this.safe('expire-bookings', () => this.bookings.expireOverdue());
  }

  /** Har soatda: 24 soatda tugaydigan bronlar haqida menejerni ogohlantirish */
  @Cron(CronExpression.EVERY_HOUR, { name: 'warn-bookings', waitForCompletion: true })
  async warnBookings() {
    await this.safe('warn-bookings', () => this.bookings.warnExpiringSoon());
  }

  /** Har kuni 00:00 — muddati o'tganlarni OVERDUE qilish va ertangi to'lov haqida SMS */
  @Cron('0 0 * * *', { name: 'payment-reminders', timeZone: TZ, waitForCompletion: true })
  async dailyPayments() {
    await this.safe('mark-overdue', () => this.markOverdue());
    await this.safe('sms-reminders', () => this.sendTomorrowReminders());
  }

  /** Har kuni 20:00 — rahbarga Telegram svodka */
  @Cron('0 20 * * *', { name: 'daily-report', timeZone: TZ, waitForCompletion: true })
  async dailyReport() {
    await this.safe('daily-report', async () => {
      const companies = await this.prisma.company.findMany({
        where: { status: CompanyStatus.ACTIVE, telegramChatId: { not: null } },
        select: { id: true },
      });
      for (const c of companies) await this.dashboard.sendDailyReport(c.id);
      return companies.length;
    });
  }

  async markOverdue() {
    const res = await this.prisma.paymentSchedule.updateMany({
      where: {
        dueDate: { lt: startOfDay() },
        status: { in: [ScheduleStatus.PENDING, ScheduleStatus.PARTIAL] },
        contract: { status: ContractStatus.ACTIVE },
      },
      data: { status: ScheduleStatus.OVERDUE },
    });
    return res.count;
  }

  async sendTomorrowReminders() {
    const tomorrow = startOfDay(new Date(Date.now() + 86_400_000));
    const dayAfter = new Date(tomorrow.getTime() + 86_400_000);
    const rows = await this.prisma.paymentSchedule.findMany({
      where: {
        dueDate: { gte: tomorrow, lt: dayAfter },
        status: { in: [ScheduleStatus.PENDING, ScheduleStatus.PARTIAL] },
        remindedAt: null,
        contract: { status: ContractStatus.ACTIVE },
      },
      include: {
        contract: {
          select: {
            number: true,
            currency: true,
            companyId: true,
            company: { select: { name: true } },
            client: { select: { fullName: true, phone: true } },
          },
        },
      },
    });
    for (const r of rows) {
      const due = D(r.amount).sub(r.paidAmount);
      const text =
        `Hurmatli ${r.contract.client.fullName}! ${r.contract.company.name}: ` +
        `№ ${r.contract.number} shartnoma bo'yicha ${formatDate(r.dueDate)} kuni ` +
        `${formatMoney(due, r.contract.currency)} to'lov muddati. O'z vaqtida to'lashingizni so'raymiz.`;
      await this.notifications.sendSms(r.contract.client.phone, text, r.contract.companyId);
      await this.prisma.paymentSchedule.update({ where: { id: r.id }, data: { remindedAt: new Date() } });
    }
    return rows.length;
  }

  private async safe(name: string, fn: () => Promise<number>) {
    try {
      const n = await fn();
      if (n) this.logger.log(`[${name}] ${n} ta yozuv qayta ishlandi`);
    } catch (e) {
      this.logger.error(`[${name}] xato: ${(e as Error).message}`, (e as Error).stack);
    }
  }
}
