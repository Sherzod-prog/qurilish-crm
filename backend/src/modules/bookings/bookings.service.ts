import { BadRequestException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import {
  ApartmentStatus,
  BookingStatus,
  LeadStatus,
  Role,
} from '../../generated/prisma/enums.js';
import { paged, paginate } from '../../common/dto/pagination.dto.js';
import { Tenant } from '../../common/tenant.js';
import { formatDate } from '../../common/utils/money.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { BookingQueryDto, CreateBookingDto } from './bookings.dto.js';

const bookingInclude = {
  apartment: {
    select: {
      id: true,
      number: true,
      status: true,
      block: { select: { name: true } },
      project: { select: { name: true } },
    },
  },
  client: { select: { id: true, fullName: true, phone: true } },
  user: { select: { id: true, fullName: true } },
} satisfies Prisma.BookingInclude;

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: CreateBookingDto, t: Tenant) {
    const companyId = t.requiredCompanyId;
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    await this.prisma.client.findFirstOrThrow({ where: { id: dto.clientId, companyId } });

    const expiresAt = dto.expiresAt
      ? new Date(dto.expiresAt)
      : new Date(Date.now() + company.bookingDays * 86_400_000);
    if (expiresAt <= new Date()) {
      throw new BadRequestException("Bron muddati kelajakda bo'lishi kerak");
    }

    return this.prisma.$transaction(async (tx) => {
      // Poyga holatini oldini olish: faqat FREE bo'lsa BOOKED ga o'tkazamiz
      const locked = await tx.apartment.updateMany({
        where: { id: dto.apartmentId, companyId, status: ApartmentStatus.FREE },
        data: { status: ApartmentStatus.BOOKED },
      });
      if (locked.count === 0) {
        throw new BadRequestException("Xonadon bo'sh emas yoki topilmadi");
      }
      const booking = await tx.booking.create({
        data: {
          companyId,
          apartmentId: dto.apartmentId,
          clientId: dto.clientId,
          userId: t.user.id,
          expiresAt,
          note: dto.note,
        },
        include: bookingInclude,
      });
      if (dto.leadId) {
        await tx.lead.updateMany({
          where: { id: dto.leadId, companyId },
          data: {
            status: LeadStatus.IN_PROGRESS,
            clientId: dto.clientId,
            apartmentId: dto.apartmentId,
          },
        });
      }
      return booking;
    });
  }

  async findAll(q: BookingQueryDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.BookingWhereInput = {
      ...t.scope,
      ...(t.user.role === Role.SALES_MANAGER && { userId: t.user.id }),
      ...(q.status && { status: q.status }),
      ...(q.projectId && { apartment: { projectId: q.projectId } }),
      ...(q.search && {
        client: {
          OR: [
            { fullName: { contains: q.search, mode: 'insensitive' } },
            { phone: { contains: q.search } },
          ],
        },
      }),
    };
    const [items, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: { createdAt: 'desc' },
        include: bookingInclude,
      }),
      this.prisma.booking.count({ where }),
    ]);
    return paged(items, total, p);
  }

  findOne(id: string, t: Tenant) {
    return this.prisma.booking.findFirstOrThrow({
      where: { id, ...t.scope },
      include: bookingInclude,
    });
  }

  async extend(id: string, expiresAt: string, t: Tenant) {
    const b = await this.getActive(id, t);
    const date = new Date(expiresAt);
    if (date <= new Date()) throw new BadRequestException("Muddat kelajakda bo'lishi kerak");
    return this.prisma.booking.update({
      where: { id: b.id },
      data: { expiresAt: date, warnedAt: null },
      include: bookingInclude,
    });
  }

  async cancel(id: string, t: Tenant) {
    const b = await this.getActive(id, t);
    return this.release(b.id, b.apartmentId, BookingStatus.CANCELLED);
  }

  /** Bronni bekor qilib, xonadonni bo'shatadi (bitta tranzaksiyada) */
  async release(bookingId: string, apartmentId: string, status: BookingStatus) {
    return this.prisma.$transaction(async (tx) => {
      await tx.apartment.updateMany({
        where: { id: apartmentId, status: ApartmentStatus.BOOKED },
        data: { status: ApartmentStatus.FREE },
      });
      return tx.booking.update({
        where: { id: bookingId },
        data: { status },
        include: bookingInclude,
      });
    });
  }

  /** CRON: muddati o'tgan bronlarni avtomatik bekor qilish */
  async expireOverdue() {
    const expired = await this.prisma.booking.findMany({
      where: { status: BookingStatus.ACTIVE, expiresAt: { lt: new Date() } },
      include: { ...bookingInclude, user: { select: { fullName: true, telegramChatId: true } } },
    });
    for (const b of expired) {
      await this.release(b.id, b.apartmentId, BookingStatus.EXPIRED);
      if (b.user.telegramChatId) {
        await this.notifications.sendTelegram(
          b.user.telegramChatId,
          `⛔️ Bron muddati tugadi va bekor qilindi:\n${b.apartment.project.name}, ${b.apartment.block.name}-blok, №${b.apartment.number}\nMijoz: ${b.client.fullName}`,
          b.companyId,
        );
      }
    }
    if (expired.length) this.logger.log(`${expired.length} ta bron muddati tugadi`);
    return expired.length;
  }

  /** CRON: 24 soat ichida tugaydigan bronlar bo'yicha menejerni ogohlantirish */
  async warnExpiringSoon() {
    const soon = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.ACTIVE,
        warnedAt: null,
        expiresAt: { gte: new Date(), lt: new Date(Date.now() + 86_400_000) },
      },
      include: { ...bookingInclude, user: { select: { fullName: true, telegramChatId: true } } },
    });
    for (const b of soon) {
      if (b.user.telegramChatId) {
        await this.notifications.sendTelegram(
          b.user.telegramChatId,
          `⚠️ Bron muddati tugayapti (${formatDate(b.expiresAt)}):\n${b.apartment.project.name}, ${b.apartment.block.name}-blok, №${b.apartment.number}\nMijoz: ${b.client.fullName} (${b.client.phone})`,
          b.companyId,
        );
      }
      await this.prisma.booking.update({ where: { id: b.id }, data: { warnedAt: new Date() } });
    }
    return soon.length;
  }

  private async getActive(id: string, t: Tenant) {
    const b = await this.findOne(id, t);
    if (b.status !== BookingStatus.ACTIVE) {
      throw new BadRequestException('Bron faol emas');
    }
    if (t.user.role === Role.SALES_MANAGER && b.user.id !== t.user.id) {
      throw new ForbiddenException('Faqat oʻz broningizni oʻzgartira olasiz');
    }
    return b;
  }
}
