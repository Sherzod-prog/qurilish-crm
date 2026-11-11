import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import {
  CompanyStatus,
  ContractStatus,
  ScheduleStatus,
} from '../../generated/prisma/enums.js';
import { Tenant } from '../../common/tenant.js';
import { D, formatDate, formatMoney, startOfDay } from '../../common/utils/money.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';

const monthStart = () => {
  const d = startOfDay();
  d.setDate(1);
  return d;
};

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Kunlik svodkani kompaniya rahbarining Telegramiga yuborish */
  async sendDailyReport(companyId: string) {
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    if (!company.telegramChatId) {
      return { sent: false, reason: 'Kompaniya sozlamalarida telegramChatId kiritilmagan' };
    }
    const text = await this.dailyReportText(companyId);
    return { sent: await this.notifications.sendTelegram(company.telegramChatId, text, companyId) };
  }

  /** SuperAdmin boshqaruv paneli: butun xolding bo'yicha */
  async admin() {
    const from = monthStart();
    const [companies, activeCompanies, projects, users, contracts, income, byCompany, names] =
      await Promise.all([
        this.prisma.company.count(),
        this.prisma.company.count({ where: { status: CompanyStatus.ACTIVE } }),
        this.prisma.project.count(),
        this.prisma.user.count({ where: { isActive: true } }),
        this.prisma.contract.count({ where: { status: { not: ContractStatus.CANCELLED } } }),
        this.prisma.transaction.groupBy({
          by: ['type', 'currency'],
          where: { isCancelled: false, date: { gte: from } },
          _sum: { amount: true },
        }),
        this.prisma.transaction.groupBy({
          by: ['companyId', 'type', 'currency'],
          where: { isCancelled: false, date: { gte: from } },
          _sum: { amount: true },
        }),
        this.prisma.company.findMany({ select: { id: true, name: true } }),
      ]);
    return {
      companies,
      activeCompanies,
      projects,
      users,
      contracts,
      month: income.map((r) => ({ type: r.type, currency: r.currency, amount: r._sum.amount })),
      byCompany: byCompany.map((r) => ({
        companyId: r.companyId,
        company: names.find((c) => c.id === r.companyId)?.name,
        type: r.type,
        currency: r.currency,
        amount: r._sum.amount,
      })),
    };
  }

  /** Kompaniya (CEO) dashboard */
  async company(t: Tenant) {
    const scope = t.scope;
    const from = monthStart();
    const today = startOfDay();

    const [apartments, salesMonth, cashMonth, receivable, overdue, leads, accounts] = await Promise.all([
      this.prisma.apartment.groupBy({ by: ['status'], where: scope, _count: { _all: true } }),
      this.prisma.contract.groupBy({
        by: ['currency'],
        where: { ...scope, status: { not: ContractStatus.CANCELLED }, signedAt: { gte: from } },
        _count: { _all: true },
        _sum: { totalAmount: true },
      }),
      this.prisma.transaction.groupBy({
        by: ['type', 'currency'],
        where: { ...scope, isCancelled: false, date: { gte: from } },
        _sum: { amount: true },
      }),
      this.prisma.contract.groupBy({
        by: ['currency'],
        where: { ...scope, status: ContractStatus.ACTIVE },
        _sum: { totalAmount: true, paidAmount: true },
      }),
      this.prisma.paymentSchedule.findMany({
        where: {
          dueDate: { lt: today },
          status: { not: ScheduleStatus.PAID },
          contract: { ...scope, status: ContractStatus.ACTIVE },
        },
        select: { amount: true, paidAmount: true, contractId: true, contract: { select: { currency: true } } },
      }),
      this.prisma.lead.groupBy({ by: ['status'], where: scope, _count: { _all: true } }),
      this.prisma.cashAccount.findMany({
        where: { ...scope, isActive: true },
        select: { id: true, name: true, type: true, currency: true, balance: true },
      }),
    ]);

    const overdueByCurrency: Record<string, string> = {};
    for (const o of overdue) {
      const cur = o.contract.currency;
      overdueByCurrency[cur] = D(overdueByCurrency[cur]).add(D(o.amount).sub(o.paidAmount)).toFixed(2);
    }
    const totalApts = apartments.reduce((s, a) => s + a._count._all, 0);
    const sold = apartments.find((a) => a.status === 'SOLD')?._count._all ?? 0;

    return {
      apartments: {
        total: totalApts,
        byStatus: Object.fromEntries(apartments.map((a) => [a.status, a._count._all])),
        soldPercent: totalApts ? +((sold / totalApts) * 100).toFixed(1) : 0,
      },
      salesMonth: salesMonth.map((s) => ({
        currency: s.currency,
        count: s._count._all,
        amount: s._sum.totalAmount,
      })),
      cashMonth: cashMonth.map((c) => ({ type: c.type, currency: c.currency, amount: c._sum.amount })),
      receivable: receivable.map((r) => ({
        currency: r.currency,
        amount: D(r._sum.totalAmount).sub(D(r._sum.paidAmount)),
      })),
      overdue: {
        contracts: new Set(overdue.map((o) => o.contractId)).size,
        byCurrency: overdueByCurrency,
      },
      leads: Object.fromEntries(leads.map((l) => [l.status, l._count._all])),
      accounts,
      monthly: await this.monthly(t),
    };
  }

  /** Oxirgi 12 oy bo'yicha kirim/chiqim (grafik uchun) */
  async monthly(t: Tenant) {
    const companyFilter = t.companyId
      ? Prisma.sql`AND "companyId" = ${t.companyId}::uuid`
      : Prisma.empty;
    const rows = await this.prisma.$queryRaw<
      { month: string; type: string; currency: string; amount: string }[]
    >`
      SELECT to_char(date_trunc('month', "date"), 'YYYY-MM') AS month,
             "type"::text AS type, "currency"::text AS currency, SUM("amount")::text AS amount
      FROM transactions
      WHERE "isCancelled" = false
        AND "date" >= date_trunc('month', now()) - interval '11 months'
        ${companyFilter}
      GROUP BY 1, 2, 3
      ORDER BY 1`;
    return rows;
  }

  /** Rahbar uchun kunlik svodka matni (Telegram, 20:00) */
  async dailyReportText(companyId: string): Promise<string> {
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    const from = startOfDay();
    const [cash, contracts, newLeads, bookings, accounts] = await Promise.all([
      this.prisma.transaction.groupBy({
        by: ['type', 'currency'],
        where: { companyId, isCancelled: false, date: { gte: from } },
        _sum: { amount: true },
      }),
      this.prisma.contract.groupBy({
        by: ['currency'],
        where: { companyId, signedAt: { gte: from }, status: { not: ContractStatus.CANCELLED } },
        _count: { _all: true },
        _sum: { totalAmount: true },
      }),
      this.prisma.lead.count({ where: { companyId, createdAt: { gte: from } } }),
      this.prisma.booking.count({ where: { companyId, createdAt: { gte: from } } }),
      this.prisma.cashAccount.findMany({ where: { companyId, isActive: true } }),
    ]);

    const line = (type: 'INCOME' | 'EXPENSE') =>
      cash
        .filter((c) => c.type === type)
        .map((c) => formatMoney(c._sum.amount ?? 0, c.currency))
        .join(', ') || '0';

    return [
      `📊 <b>${company.name}</b> — kunlik hisobot (${formatDate(new Date())})`,
      '',
      `💰 Kirim: ${line('INCOME')}`,
      `💸 Chiqim: ${line('EXPENSE')}`,
      `📝 Yangi shartnomalar: ${contracts.reduce((s, c) => s + c._count._all, 0)} ta` +
        (contracts.length
          ? ` (${contracts.map((c) => formatMoney(c._sum.totalAmount ?? 0, c.currency)).join(', ')})`
          : ''),
      `🟡 Yangi bronlar: ${bookings} ta`,
      `👤 Yangi lidlar: ${newLeads} ta`,
      '',
      '🏦 <b>Kassa qoldiqlari:</b>',
      ...accounts.map((a) => `• ${a.name}: ${formatMoney(a.balance, a.currency)}`),
    ].join('\n');
  }
}
