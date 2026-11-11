import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PaginationDto, paged, paginate } from '../../common/dto/pagination.dto.js';
import { Tenant } from '../../common/tenant.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateClientDto, UpdateClientDto } from './clients.dto.js';

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateClientDto, t: Tenant) {
    return this.prisma.client.create({
      data: { ...dto, companyId: t.requiredCompanyId },
    });
  }

  async findAll(q: PaginationDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.ClientWhereInput = {
      ...t.scope,
      ...(q.search && {
        OR: [
          { fullName: { contains: q.search, mode: 'insensitive' } },
          { phone: { contains: q.search } },
          { passportSeries: { contains: q.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await Promise.all([
      this.prisma.client.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { contracts: true } } },
      }),
      this.prisma.client.count({ where }),
    ]);
    return paged(items, total, p);
  }

  findOne(id: string, t: Tenant) {
    return this.prisma.client.findFirstOrThrow({
      where: { id, ...t.scope },
      include: {
        contracts: {
          orderBy: { signedAt: 'desc' },
          include: {
            apartment: {
              select: { number: true, block: { select: { name: true } }, project: { select: { name: true } } },
            },
          },
        },
        bookings: { where: { status: 'ACTIVE' } },
      },
    });
  }

  async update(id: string, dto: UpdateClientDto, t: Tenant) {
    await this.findOne(id, t);
    return this.prisma.client.update({ where: { id }, data: dto });
  }

  async remove(id: string, t: Tenant) {
    const c = await this.findOne(id, t);
    if (c.contracts.length || c.bookings.length) {
      throw new BadRequestException("Mijozda shartnoma yoki bron bor — o'chirib bo'lmaydi");
    }
    return this.prisma.client.delete({ where: { id } });
  }
}
