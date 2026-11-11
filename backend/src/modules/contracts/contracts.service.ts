import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import {
  ApartmentStatus,
  BookingStatus,
  ContractStatus,
  LeadStatus,
  Role,
} from '../../generated/prisma/enums.js';
import { paged, paginate } from '../../common/dto/pagination.dto.js';
import { Tenant } from '../../common/tenant.js';
import { D } from '../../common/utils/money.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  CalculateDto,
  ContractQueryDto,
  CreateContractDto,
} from './contracts.dto.js';
import { calculateInstallment } from './installment.js';

const contractListInclude = {
  client: { select: { id: true, fullName: true, phone: true } },
  manager: { select: { id: true, fullName: true } },
  apartment: {
    select: {
      id: true,
      number: true,
      rooms: true,
      block: { select: { name: true } },
      project: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.ContractInclude;

@Injectable()
export class ContractsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Tezkor kalkulyator: shartnoma tuzmasdan grafikni ko'rish */
  async calculate(dto: CalculateDto, t: Tenant) {
    const apt = await this.prisma.apartment.findFirstOrThrow({
      where: { id: dto.apartmentId, ...t.scope },
      include: { company: { select: { currency: true } } },
    });
    const result = calculateInstallment({
      area: apt.area,
      pricePerM2: dto.pricePerM2 ?? apt.pricePerM2,
      discountPercent: dto.discountPercent,
      discountAmount: dto.discountAmount,
      downPayment: dto.downPayment,
      downPaymentPercent: dto.downPaymentPercent,
      months: dto.months,
      signedAt: dto.signedAt ? new Date(dto.signedAt) : new Date(),
      firstPaymentDate: dto.firstPaymentDate ? new Date(dto.firstPaymentDate) : undefined,
    });
    return {
      currency: apt.company.currency,
      area: apt.area,
      pricePerM2: dto.pricePerM2 ?? apt.pricePerM2,
      ...result,
    };
  }

  async create(dto: CreateContractDto, t: Tenant) {
    const companyId = t.requiredCompanyId;
    const signedAt = dto.signedAt ? new Date(dto.signedAt) : new Date();

    return this.prisma.$transaction(async (tx) => {
      const apt = await tx.apartment.findFirstOrThrow({
        where: { id: dto.apartmentId, companyId },
        include: {
          company: { select: { currency: true } },
          bookings: { where: { status: BookingStatus.ACTIVE } },
        },
      });
      await tx.client.findFirstOrThrow({ where: { id: dto.clientId, companyId } });

      const booking = apt.bookings[0];
      if (apt.status === ApartmentStatus.BOOKED) {
        if (!booking || booking.clientId !== dto.clientId) {
          throw new BadRequestException('Xonadon boshqa mijozga bron qilingan');
        }
      } else if (apt.status !== ApartmentStatus.FREE) {
        throw new BadRequestException('Xonadon sotuvda emas yoki allaqachon sotilgan');
      }

      // Faqat FREE/BOOKED holatdan SOLD ga o'tkazish (poyga holatidan himoya)
      const locked = await tx.apartment.updateMany({
        where: { id: apt.id, status: apt.status },
        data: { status: ApartmentStatus.SOLD },
      });
      if (locked.count === 0) throw new BadRequestException('Xonadon holati o‘zgardi, qayta urinib ko‘ring');

      const pricePerM2 = D(dto.pricePerM2 ?? apt.pricePerM2);
      const calc = calculateInstallment({
        area: apt.area,
        pricePerM2,
        discountPercent: dto.discountPercent,
        discountAmount: dto.discountAmount,
        downPayment: dto.downPayment,
        downPaymentPercent: dto.downPaymentPercent,
        months: dto.months,
        signedAt,
        firstPaymentDate: dto.firstPaymentDate ? new Date(dto.firstPaymentDate) : undefined,
      });

      const number = dto.number ?? (await this.nextNumber(tx, companyId, signedAt));
      const contract = await tx.contract.create({
        data: {
          companyId,
          number,
          apartmentId: apt.id,
          clientId: dto.clientId,
          managerId: t.user.id,
          signedAt,
          currency: apt.company.currency,
          area: apt.area,
          pricePerM2,
          discount: calc.discount,
          totalAmount: calc.totalAmount,
          downPayment: calc.downPayment,
          months: calc.months,
          note: dto.note,
          schedule: {
            create: calc.schedule.map((s) => ({
              index: s.index,
              dueDate: s.dueDate,
              amount: s.amount,
            })),
          },
        },
        include: { ...contractListInclude, schedule: { orderBy: { index: 'asc' } } },
      });

      if (booking) {
        await tx.booking.update({
          where: { id: booking.id },
          data: { status: BookingStatus.CONVERTED },
        });
      }
      if (dto.leadId) {
        await tx.lead.updateMany({
          where: { id: dto.leadId, companyId },
          data: { status: LeadStatus.SOLD, clientId: dto.clientId, apartmentId: apt.id },
        });
      }
      return contract;
    });
  }

  async findAll(q: ContractQueryDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.ContractWhereInput = {
      ...t.scope,
      ...(t.user.role === Role.SALES_MANAGER && { managerId: t.user.id }),
      ...(q.status && { status: q.status }),
      ...(q.clientId && { clientId: q.clientId }),
      ...(q.projectId && { apartment: { projectId: q.projectId } }),
      ...(q.search && {
        OR: [
          { number: { contains: q.search, mode: 'insensitive' } },
          { client: { fullName: { contains: q.search, mode: 'insensitive' } } },
          { client: { phone: { contains: q.search } } },
        ],
      }),
    };
    const [items, total] = await Promise.all([
      this.prisma.contract.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: { signedAt: 'desc' },
        include: contractListInclude,
      }),
      this.prisma.contract.count({ where }),
    ]);
    return paged(items, total, p);
  }

  async findOne(id: string, t: Tenant) {
    const contract = await this.prisma.contract.findFirstOrThrow({
      where: { id, ...t.scope },
      include: {
        ...contractListInclude,
        client: true,
        schedule: { orderBy: { index: 'asc' } },
        transactions: {
          where: { isCancelled: false },
          orderBy: { date: 'desc' },
          select: {
            id: true,
            date: true,
            amount: true,
            currency: true,
            contractAmount: true,
            account: { select: { name: true } },
          },
        },
      },
    });
    if (t.user.role === Role.SALES_MANAGER && contract.managerId !== t.user.id) {
      throw new ForbiddenException();
    }
    const debt = D(contract.totalAmount).sub(contract.paidAmount);
    const overdue = contract.schedule
      .filter((s) => s.status === 'OVERDUE')
      .reduce((sum, s) => sum.add(D(s.amount).sub(s.paidAmount)), D(0));
    return { ...contract, debt, overdue };
  }

  /** Shartnomani bekor qilish: xonadon bo'shatiladi. To'lovlar qaytarilishi Kassa orqali alohida rasmiylashtiriladi. */
  async cancel(id: string, reason: string, t: Tenant) {
    const c = await this.findOne(id, t);
    if (c.status === ContractStatus.CANCELLED) {
      throw new BadRequestException('Shartnoma allaqachon bekor qilingan');
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.apartment.update({
        where: { id: c.apartmentId },
        data: { status: ApartmentStatus.FREE },
      });
      return tx.contract.update({
        where: { id },
        data: {
          status: ContractStatus.CANCELLED,
          note: [c.note, `Bekor qilindi: ${reason}`].filter(Boolean).join('\n'),
        },
      });
    });
  }

  private async nextNumber(tx: Prisma.TransactionClient, companyId: string, date: Date) {
    const year = date.getFullYear();
    const count = await tx.contract.count({
      where: { companyId, number: { startsWith: `${year}-` } },
    });
    return `${year}-${String(count + 1).padStart(4, '0')}`;
  }
}
