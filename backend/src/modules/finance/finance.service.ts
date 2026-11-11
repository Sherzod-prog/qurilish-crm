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
  ScheduleQueryDto,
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
function convert(amount: Decimal, from: Currency, to: Currency, rate?: number) {
  if (from === to) return amount;
  if (!rate) {
    throw new BadRequestException(`Valyutalar farq qiladi (${from} → ${to}): exchangeRate kiriting`);
  }
  return round2(from === Currency.UZS ? amount.div(rate) : amount.mul(rate));
}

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
    return this.prisma.category.create({ data: { ...dto, companyId: t.requiredCompanyId } });
  }

  findCategories(t: Tenant, type?: TransactionType) {
    return this.prisma.category.findMany({
      where: { ...t.scope, ...(type && { type }) },
      orderBy: { name: 'asc' },
    });
  }

  async updateCategory(id: string, dto: UpdateCategoryDto, t: Tenant) {
    await this.prisma.category.findFirstOrThrow({ where: { id, ...t.scope } });
    return this.prisma.category.update({ where: { id }, data: dto });
  }

  async removeCategory(id: string, t: Tenant) {
    await this.prisma.category.findFirstOrThrow({ where: { id, ...t.scope } });
    return this.prisma.category.delete({ where: { id } });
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

        if (dto.categoryId) {
          const cat = await tx.category.findFirstOrThrow({ where: { id: dto.categoryId, companyId } });
          if (cat.type !== dto.type) throw new BadRequestException('Modda turi tranzaksiya turiga mos emas');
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
          contractAmount = convert(amount, account.currency, contract.currency, dto.exchangeRate);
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
            date: dto.date ? new Date(dto.date) : new Date(),
            categoryId: dto.categoryId,
            projectId,
            contractId: dto.contractId,
            supplierId: dto.supplierId,
            contractorId,
            workActId: dto.workActId,
            exchangeRate: dto.exchangeRate,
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
      const received = convert(amount, from.currency, to.currency, dto.exchangeRate);
      const note = dto.description ?? `O'tkazma: ${from.name} → ${to.name}`;

      const out = await tx.transaction.create({
        data: {
          companyId,
          accountId: from.id,
          type: TransactionType.EXPENSE,
          amount,
          currency: from.currency,
          exchangeRate: dto.exchangeRate,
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
          exchangeRate: dto.exchangeRate,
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
