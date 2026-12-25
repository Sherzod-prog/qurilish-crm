import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import {
  ContractStatus,
  Currency,
  ScheduleStatus,
  TransactionType,
  WorkActStatus,
} from '../../generated/prisma/enums.js';
import { PaginationDto, paged, paginate } from '../../common/dto/pagination.dto.js';
import { SALE_CURRENCY } from '../../common/sale-currency.js';
import { Tenant } from '../../common/tenant.js';
import { PrismaTx } from '../../common/types.js';
import { D, Decimal, formatDate, formatMoney, round2, startOfDay } from '../../common/utils/money.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { allocatePayment, deallocatePayment } from '../contracts/payment-allocation.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import {
  CreateAccountDto,
  CreateCategoryDto,
  CreateTransactionDto,
  PeriodQueryDto,
  RateOnQueryDto,
  ScheduleQueryDto,
  SetExchangeRateDto,
  TransactionQueryDto,
  TransferDto,
  UpdateAccountDto,
  UpdateCategoryDto,
} from './finance.dto.js';

const txInclude = {
  account: { select: { id: true, name: true, type: true } },
  category: { select: { id: true, name: true } },
  project: { select: { id: true, name: true } },
  contract: { select: { id: true, number: true, client: { select: { fullName: true } } } },
  supplier: { select: { id: true, name: true } },
  contractor: { select: { id: true, name: true } },
  createdBy: { select: { id: true, fullName: true } },
} satisfies Prisma.TransactionInclude;

/** Valyuta konvertatsiyasi: 1 USD = rate UZS */
function convert(amount: Decimal, from: Currency, to: Currency, rate: Decimal) {
  if (from === to) return amount;
  return round2(from === Currency.UZS ? amount.div(rate) : amount.mul(rate));
}

/** Sana -> kalendar kuni (server mahalliy vaqti bo'yicha), @db.Date ustuni uchun UTC yarim tun */
export function toDay(date: Date | string = new Date()): Date {
  const d = typeof date === 'string' && /^d{4}-d{2}-d{2}$/.test(date) ? new Date(`${date}T00:00:00`) : new Date(date);
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}
const dayLabel = (d: Date) => d.toISOString().slice(0, 10).split('-').reverse().join('.');

@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  // ======================= SCHETLAR =======================

  createAccount(dto: CreateAccountDto, t: Tenant) {
    return this.prisma.cashAccount.create({ data: { ...dto, companyId: t.requiredCompanyId } });
  }

  findAccounts(t: Tenant) {
    return this.prisma.cashAccount.findMany({
      where: t.scope,
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
  }

  async updateAccount(id: string, dto: UpdateAccountDto, t: Tenant) {
    await this.prisma.cashAccount.findFirstOrThrow({ where: { id, ...t.scope } });
    return this.prisma.cashAccount.update({ where: { id }, data: dto });
  }

  // ======================= MODDALAR =======================

  createCategory(dto: CreateCategoryDto, t: Tenant) {
    this.assertSaleFlag(dto.type, dto.isContractPayment);
    return this.prisma.category.create({ data: { ...dto, companyId: t.requiredCompanyId } });
  }

  /** "Xonadon sotuvi" belgisi faqat kirim moddasida bo'lishi mumkin */
  private assertSaleFlag(type: TransactionType | undefined, isContractPayment: boolean | undefined) {
    if (isContractPayment && type === TransactionType.EXPENSE) {
      throw new BadRequestException("Xonadon sotuvi belgisi faqat kirim moddasiga qo'yiladi");
    }
  }

  findCategories(t: Tenant, type?: TransactionType) {
    return this.prisma.category.findMany({
      where: { ...t.scope, ...(type && { type }) },
      orderBy: { name: 'asc' },
    });
  }

  async updateCategory(id: string, dto: UpdateCategoryDto, t: Tenant) {
    const cat = await this.prisma.category.findFirstOrThrow({ where: { id, ...t.scope } });
    this.assertSaleFlag(dto.type ?? cat.type, dto.isContractPayment ?? cat.isContractPayment);
    return this.prisma.category.update({ where: { id }, data: dto });
  }

  async removeCategory(id: string, t: Tenant) {
    await this.prisma.category.findFirstOrThrow({ where: { id, ...t.scope } });
    return this.prisma.category.delete({ where: { id } });
  }

  // ======================= DOLLAR KURSI =======================

  findRates(q: PaginationDto, t: Tenant) {
    const p = paginate(q);
    const where = { companyId: t.requiredCompanyId };
    return Promise.all([
      this.prisma.exchangeRate.findMany({ where, orderBy: { date: 'desc' }, skip: p.skip, take: p.take }),
      this.prisma.exchangeRate.count({ where }),
    ]).then(([items, total]) => paged(items, total, p));
  }

  /** Kursni sana bo'yicha belgilash (shu sanada bo'lsa — yangilanadi) */
  setRate(dto: SetExchangeRateDto, t: Tenant) {
    const companyId = t.requiredCompanyId;
    const date = toDay(dto.date);
    if (date > toDay()) throw new BadRequestException('Kelajakdagi sana uchun kurs belgilab bo‘lmaydi');
    return this.prisma.exchangeRate.upsert({
      where: { companyId_date: { companyId, date } },
      create: { companyId, date, rate: dto.rate },
      update: { rate: dto.rate },
    });
  }

  async removeRate(id: string, t: Tenant) {
    await this.prisma.exchangeRate.findFirstOrThrow({ where: { id, companyId: t.requiredCompanyId } });
    return this.prisma.exchangeRate.delete({ where: { id } });
  }

  /** Berilgan sanada amal qiluvchi kurs: shu kundagi yoki undan oldingi eng so'nggisi */
  async rateOn(q: RateOnQueryDto, t: Tenant) {
    const rate = await this.findRate(this.prisma, t.requiredCompanyId, q.date ?? new Date());
    return { date: toDay(q.date ?? new Date()), rate };
  }

  private findRate(db: PrismaTx | PrismaService, companyId: string, date: Date | string) {
    return db.exchangeRate.findFirst({
      where: { companyId, date: { lte: toDay(date) } },
      orderBy: { date: 'desc' },
    });
  }

  /** USD operatsiyasi uchun kurs majburiy */
  private async requireRate(db: PrismaTx, companyId: string, date: Date | string) {
    const r = await this.findRate(db, companyId, date);
    if (!r) {
      throw new BadRequestException(
        `${dayLabel(toDay(date))} sanasi uchun dollar kursi belgilanmagan. Avval Kassa → "Dollar kursi" bo'limida kursni kiriting`,
      );
    }
    return r.rate;
  }

  // ======================= TRANZAKSIYALAR =======================

  /**
   * Kirim/chiqim — ACID: schet qatori `FOR UPDATE` bilan bloklanadi,
   * balans, tranzaksiya, rassrochka grafigi va ish akti bitta tranzaksiyada yangilanadi.
   */
  async createTransaction(dto: CreateTransactionDto, t: Tenant) {
    const companyId = t.requiredCompanyId;
    if (dto.contractId && dto.type !== TransactionType.INCOME) {
      throw new BadRequestException("Shartnoma bo'yicha faqat kirim (INCOME) qilinadi");
    }
    if ((dto.supplierId || dto.contractorId || dto.workActId) && dto.type !== TransactionType.EXPENSE) {
      throw new BadRequestException("Postavshik/pudratchiga to'lov faqat chiqim (EXPENSE) bo'ladi");
    }

    return this.prisma.$transaction(
      async (tx) => {
        const account = await this.lockAccount(tx, dto.accountId, companyId);
        if (!account.isActive) throw new BadRequestException('Schet faol emas');
        const amount = round2(dto.amount);
        const date = dto.date ? new Date(dto.date) : new Date();
        if (dto.contractId && account.currency !== SALE_CURRENCY) {
          throw new BadRequestException("Xonadon sotuvi bo'yicha to'lov faqat so'mda (UZS schetga) qabul qilinadi");
        }
        // Dollar operatsiyasi: shu sanada amal qilgan kurs yozib qo'yiladi
        const exchangeRate =
          account.currency === Currency.USD ? await this.requireRate(tx, companyId, date) : undefined;

        let categoryId = dto.categoryId;
        if (categoryId) {
          const cat = await tx.category.findFirstOrThrow({ where: { id: categoryId, companyId } });
          if (cat.type !== dto.type) throw new BadRequestException('Modda turi tranzaksiya turiga mos emas');
          // Xonadon sotuvi: pul aniq mijozning aniq shartnomasiga yozilishi shart
          if (cat.isContractPayment && !dto.contractId) {
            throw new BadRequestException(
              `"${cat.name}" bo'yicha kirimda mijoz va uning shartnomasini tanlash majburiy`,
            );
          }
        } else if (dto.contractId) {
          // Shartnoma to'lovi moddasiz kelsa (masalan, shartnoma sahifasidan) — sotuv moddasiga yoziladi
          const saleCat = await tx.category.findFirst({
            where: { companyId, type: TransactionType.INCOME, isContractPayment: true },
            orderBy: { createdAt: 'asc' },
          });
          categoryId = saleCat?.id;
        }
        if (dto.projectId) await tx.project.findFirstOrThrow({ where: { id: dto.projectId, companyId } });
        if (dto.supplierId) await tx.supplier.findFirstOrThrow({ where: { id: dto.supplierId, companyId } });
        if (dto.contractorId) await tx.contractor.findFirstOrThrow({ where: { id: dto.contractorId, companyId } });

        if (dto.type === TransactionType.EXPENSE && D(account.balance).lt(amount)) {
          throw new BadRequestException(
            `Schetda mablag' yetarli emas. Qoldiq: ${formatMoney(account.balance, account.currency)}`,
          );
        }

        let contractAmount: Decimal | undefined;
        let projectId = dto.projectId;
        if (dto.contractId) {
          const contract = await tx.contract.findFirstOrThrow({
            where: { id: dto.contractId, companyId },
            include: { apartment: { select: { projectId: true } } },
          });
          if (contract.status === ContractStatus.CANCELLED) {
            throw new BadRequestException('Shartnoma bekor qilingan');
          }
          if (contract.currency !== SALE_CURRENCY) {
            throw new BadRequestException("Shartnoma so'mda emas — to'lovni qabul qilib bo'lmaydi");
          }
          contractAmount = amount;
          projectId ??= contract.apartment.projectId;
        }

        let contractorId = dto.contractorId;
        if (dto.workActId) {
          const act = await tx.workAct.findFirstOrThrow({ where: { id: dto.workActId, companyId } });
          if (act.status === WorkActStatus.DRAFT) throw new BadRequestException('Ish akti hali tasdiqlanmagan');
          contractorId ??= act.contractorId;
          projectId ??= act.projectId;
        }

        const created = await tx.transaction.create({
          data: {
            companyId,
            accountId: account.id,
            type: dto.type,
            amount,
            currency: account.currency,
            date,
            categoryId,
            projectId,
            contractId: dto.contractId,
            supplierId: dto.supplierId,
            contractorId,
            workActId: dto.workActId,
            exchangeRate,
            contractAmount,
            description: dto.description,
            createdById: t.user.id,
          },
          include: txInclude,
        });

        await tx.cashAccount.update({
          where: { id: account.id },
          data: {
            balance: dto.type === TransactionType.INCOME ? { increment: amount } : { decrement: amount },
          },
        });

        if (dto.contractId && contractAmount) {
          await allocatePayment(tx, dto.contractId, contractAmount);
        }
        if (dto.workActId) await this.refreshWorkAct(tx, dto.workActId);

        return created;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 15_000 },
    );
  }

  /** Schetlar arasi o'tkazma (Kassa → Bank va h.k.) */
  async transfer(dto: TransferDto, t: Tenant) {
    const companyId = t.requiredCompanyId;
    if (dto.fromAccountId === dto.toAccountId) throw new BadRequestException('Schetlar bir xil');

    return this.prisma.$transaction(async (tx) => {
      // Deadlockning oldini olish: har doim bir xil tartibda bloklaymiz
      const [a, b] = [dto.fromAccountId, dto.toAccountId].sort();
      const locked = new Map(
        [await this.lockAccount(tx, a, companyId), await this.lockAccount(tx, b, companyId)].map(
          (acc) => [acc.id, acc],
        ),
      );
      const from = locked.get(dto.fromAccountId)!;
      const to = locked.get(dto.toAccountId)!;
      const amount = round2(dto.amount);
      if (D(from.balance).lt(amount)) throw new BadRequestException("Mablag' yetarli emas");
      const involvesUsd = from.currency === Currency.USD || to.currency === Currency.USD;
      const rate = dto.exchangeRate
        ? D(dto.exchangeRate)
        : involvesUsd
          ? await this.requireRate(tx, companyId, new Date())
          : undefined;
      const received = rate ? convert(amount, from.currency, to.currency, rate) : amount;
      const note = dto.description ?? `O'tkazma: ${from.name} → ${to.name}`;

      const out = await tx.transaction.create({
        data: {
          companyId,
          accountId: from.id,
          type: TransactionType.EXPENSE,
          amount,
          currency: from.currency,
          exchangeRate: rate,
          description: note,
          createdById: t.user.id,
        },
      });
      const inc = await tx.transaction.create({
        data: {
          companyId,
          accountId: to.id,
          type: TransactionType.INCOME,
          amount: received,
          currency: to.currency,
          exchangeRate: rate,
          description: note,
          createdById: t.user.id,
        },
      });
      await tx.cashAccount.update({ where: { id: from.id }, data: { balance: { decrement: amount } } });
      await tx.cashAccount.update({ where: { id: to.id }, data: { balance: { increment: received } } });
      return { out, in: inc };
    });
  }

  async findTransactions(q: TransactionQueryDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.TransactionWhereInput = {
      ...t.scope,
      ...(!q.includeCancelled && { isCancelled: false }),
      ...(q.accountId && { accountId: q.accountId }),
      ...(q.accountType && { account: { type: q.accountType } }),
      ...(q.type && { type: q.type }),
      ...(q.categoryId && { categoryId: q.categoryId }),
      ...(q.projectId && { projectId: q.projectId }),
      ...(q.contractId && { contractId: q.contractId }),
      ...((q.from || q.to) && {
        date: { ...(q.from && { gte: new Date(q.from) }), ...(q.to && { lte: new Date(q.to) }) },
      }),
      ...(q.search && { description: { contains: q.search, mode: 'insensitive' } }),
    };
    const [items, total, sums] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: { date: 'desc' },
        include: txInclude,
      }),
      this.prisma.transaction.count({ where }),
      this.prisma.transaction.groupBy({
        by: ['type', 'currency'],
        where: { ...where, isCancelled: false },
        _sum: { amount: true },
      }),
    ]);
    return {
      ...paged(items, total, p),
      totals: sums.map((s) => ({ type: s.type, currency: s.currency, amount: s._sum.amount })),
    };
  }

  /** Tranzaksiyani bekor qilish (o'chirilmaydi — audit uchun saqlanadi) */
  async cancelTransaction(id: string, reason: string, t: Tenant) {
    return this.prisma.$transaction(async (tx) => {
      const trx = await tx.transaction.findFirstOrThrow({ where: { id, ...t.scope } });
      if (trx.isCancelled) throw new BadRequestException('Tranzaksiya allaqachon bekor qilingan');
      const account = await this.lockAccount(tx, trx.accountId, trx.companyId);
      const amount = D(trx.amount);

      if (trx.type === TransactionType.INCOME && D(account.balance).lt(amount)) {
        throw new BadRequestException("Bekor qilish uchun schetda mablag' yetarli emas");
      }
      await tx.cashAccount.update({
        where: { id: account.id },
        data: {
          balance: trx.type === TransactionType.INCOME ? { decrement: amount } : { increment: amount },
        },
      });
      const updated = await tx.transaction.update({
        where: { id },
        data: {
          isCancelled: true,
          description: [trx.description, `BEKOR QILINDI: ${reason}`].filter(Boolean).join(' | '),
        },
      });
      if (trx.contractId && trx.contractAmount) {
        await deallocatePayment(tx, trx.contractId, D(trx.contractAmount));
      }
      if (trx.workActId) await this.refreshWorkAct(tx, trx.workActId);
      return updated;
    });
  }

  // ======================= HISOBOTLAR =======================

  /** Davr bo'yicha kirim/chiqim: valyuta, modda va obyekt kesimida */
  async summary(q: PeriodQueryDto, t: Tenant) {
    const where: Prisma.TransactionWhereInput = {
      ...t.scope,
      isCancelled: false,
      ...((q.from || q.to) && {
        date: { ...(q.from && { gte: new Date(q.from) }), ...(q.to && { lte: new Date(q.to) }) },
      }),
    };
    const [byCurrency, byCategory, byProject, accounts] = await Promise.all([
      this.prisma.transaction.groupBy({ by: ['type', 'currency'], where, _sum: { amount: true } }),
      this.prisma.transaction.groupBy({
        by: ['type', 'currency', 'categoryId'],
        where,
        _sum: { amount: true },
      }),
      this.prisma.transaction.groupBy({
        by: ['type', 'currency', 'projectId'],
        where,
        _sum: { amount: true },
      }),
      this.prisma.cashAccount.findMany({
        where: { ...t.scope, isActive: true },
        select: { id: true, name: true, type: true, currency: true, balance: true },
      }),
    ]);
    const [categories, projects] = await Promise.all([
      this.prisma.category.findMany({ where: t.scope, select: { id: true, name: true } }),
      this.prisma.project.findMany({ where: t.scope, select: { id: true, name: true } }),
    ]);
    const name = (list: { id: string; name: string }[], id: string | null) =>
      list.find((x) => x.id === id)?.name ?? "Ko'rsatilmagan";

    return {
      accounts,
      totals: byCurrency.map((r) => ({ type: r.type, currency: r.currency, amount: r._sum.amount })),
      byCategory: byCategory.map((r) => ({
        type: r.type,
        currency: r.currency,
        categoryId: r.categoryId,
        category: name(categories, r.categoryId),
        amount: r._sum.amount,
      })),
      byProject: byProject.map((r) => ({
        type: r.type,
        currency: r.currency,
        projectId: r.projectId,
        project: name(projects, r.projectId),
        amount: r._sum.amount,
      })),
    };
  }

  /** To'lov grafiklari (barcha shartnomalar bo'yicha), muddat bo'yicha */
  async schedules(q: ScheduleQueryDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.PaymentScheduleWhereInput = {
      contract: { ...t.scope, status: { not: ContractStatus.CANCELLED } },
      ...(q.status && { status: q.status }),
      ...((q.from || q.to) && {
        dueDate: { ...(q.from && { gte: new Date(q.from) }), ...(q.to && { lte: new Date(q.to) }) },
      }),
    };
    const [items, total] = await Promise.all([
      this.prisma.paymentSchedule.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: { dueDate: 'asc' },
        include: {
          contract: {
            select: {
              id: true,
              number: true,
              currency: true,
              client: { select: { fullName: true, phone: true } },
            },
          },
        },
      }),
      this.prisma.paymentSchedule.count({ where }),
    ]);
    return paged(items, total, p);
  }

  /** Qarzdorlar monitoringi: muddati o'tgan to'lovlar shartnoma kesimida */
  async debtors(q: PaginationDto, t: Tenant) {
    const today = startOfDay();
    const rows = await this.prisma.paymentSchedule.findMany({
      where: {
        dueDate: { lt: today },
        status: { not: ScheduleStatus.PAID },
        contract: {
          ...t.scope,
          status: ContractStatus.ACTIVE,
          ...(q.search && {
            OR: [
              { number: { contains: q.search, mode: 'insensitive' } },
              { client: { fullName: { contains: q.search, mode: 'insensitive' } } },
              { client: { phone: { contains: q.search } } },
            ],
          }),
        },
      },
      orderBy: { dueDate: 'asc' },
      include: {
        contract: {
          select: {
            id: true,
            number: true,
            currency: true,
            totalAmount: true,
            paidAmount: true,
            client: { select: { id: true, fullName: true, phone: true } },
            manager: { select: { fullName: true } },
            apartment: {
              select: { number: true, block: { select: { name: true } }, project: { select: { name: true } } },
            },
          },
        },
      },
    });

    const map = new Map<string, any>();
    for (const r of rows) {
      const debt = D(r.amount).sub(r.paidAmount);
      const entry = map.get(r.contractId) ?? {
        contract: r.contract,
        overdueAmount: D(0),
        overdueCount: 0,
        oldestDueDate: r.dueDate,
        daysOverdue: Math.floor((today.getTime() - r.dueDate.getTime()) / 86_400_000),
      };
      entry.overdueAmount = entry.overdueAmount.add(debt);
      entry.overdueCount++;
      map.set(r.contractId, entry);
    }
    const all = [...map.values()].sort((a, b) => b.daysOverdue - a.daysOverdue);
    const p = paginate(q);
    return paged(all.slice(p.skip, p.skip + p.take), all.length, p);
  }

  /** Qarzdorga SMS eslatma yuborish */
  async remindDebtor(contractId: string, t: Tenant) {
    const c = await this.prisma.contract.findFirstOrThrow({
      where: { id: contractId, ...t.scope },
      include: {
        client: true,
        company: { select: { name: true } },
        schedule: {
          where: { dueDate: { lt: startOfDay() }, status: { not: ScheduleStatus.PAID } },
        },
      },
    });
    const debt = c.schedule.reduce((s, r) => s.add(D(r.amount).sub(r.paidAmount)), D(0));
    if (debt.lte(0)) throw new BadRequestException("Muddati o'tgan qarz yo'q");
    const oldest = c.schedule.map((s) => s.dueDate).sort((a, b) => a.getTime() - b.getTime())[0];
    const text =
      `Hurmatli ${c.client.fullName}! ${c.company.name}: № ${c.number} shartnoma bo'yicha ` +
      `${formatDate(oldest)} dan muddati o'tgan qarzdorlik ${formatMoney(debt, c.currency)}. ` +
      `Iltimos, to'lovni amalga oshiring.`;
    const sent = await this.notifications.sendSms(c.client.phone, text, c.companyId);
    return { sent, message: text };
  }

  // ======================= YORDAMCHI =======================

  private async lockAccount(tx: PrismaTx, id: string, companyId: string) {
    await tx.$queryRaw`SELECT id FROM cash_accounts WHERE id = ${id}::uuid FOR UPDATE`;
    return tx.cashAccount.findFirstOrThrow({ where: { id, companyId } });
  }

  private async refreshWorkAct(tx: PrismaTx, workActId: string) {
    const act = await tx.workAct.findUniqueOrThrow({ where: { id: workActId } });
    const paid = await tx.transaction.aggregate({
      where: { workActId, isCancelled: false, type: TransactionType.EXPENSE },
      _sum: { amount: true },
    });
    const status = D(paid._sum.amount).gte(act.amount) ? WorkActStatus.PAID : WorkActStatus.APPROVED;
    if (status !== act.status) {
      await tx.workAct.update({ where: { id: workActId }, data: { status } });
    }
  }
}
