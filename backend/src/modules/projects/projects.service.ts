import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { ApartmentStatus } from '../../generated/prisma/enums.js';
import { PaginationDto, paged, paginate } from '../../common/dto/pagination.dto.js';
import { SALE_CURRENCY } from '../../common/sale-currency.js';
import { Tenant } from '../../common/tenant.js';
import { D } from '../../common/utils/money.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  ApartmentQueryDto,
  BulkPriceDto,
  CreateApartmentDto,
  CreateBlockDto,
  CreateProjectDto,
  UpdateApartmentDto,
  UpdateBlockDto,
  UpdateProjectDto,
} from './projects.dto.js';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  // ======================= LOYIHALAR =======================

  createProject(dto: CreateProjectDto, t: Tenant) {
    const { startDate, endDate, ...data } = dto;
    return this.prisma.project.create({
      data: {
        ...data,
        ...(startDate && { startDate: new Date(`${startDate}T00:00:00.000Z`) }),
        ...(endDate && { endDate: new Date(`${endDate}T00:00:00.000Z`) }),
        companyId: t.requiredCompanyId,
      },
    });
  }

  async findProjects(q: PaginationDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.ProjectWhereInput = {
      ...t.scope,
      ...(q.search && { name: { contains: q.search, mode: 'insensitive' } }),
    };
    const [items, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: { createdAt: 'desc' },
        include: {
          company: { select: { id: true, name: true } },
          _count: { select: { blocks: true, apartments: true } },
        },
      }),
      this.prisma.project.count({ where }),
    ]);

    // Har bir loyiha bo'yicha xonadon statuslari statistikasi
    const stats = await this.prisma.apartment.groupBy({
      by: ['projectId', 'status'],
      where: { projectId: { in: items.map((i) => i.id) } },
      _count: { _all: true },
    });
    return paged(
      items.map((pr) => ({
        ...pr,
        stats: Object.fromEntries(
          stats
            .filter((s) => s.projectId === pr.id)
            .map((s) => [s.status, s._count._all]),
        ),
      })),
      total,
      p,
    );
  }

  findProject(id: string, t: Tenant) {
    return this.prisma.project.findFirstOrThrow({
      where: { id, ...t.scope },
      include: {
        blocks: { orderBy: { name: 'asc' } },
        _count: { select: { apartments: true } },
      },
    });
  }

  async updateProject(id: string, dto: UpdateProjectDto, t: Tenant) {
    await this.findProject(id, t);
    const { startDate, endDate, ...data } = dto;
    return this.prisma.project.update({
      where: { id },
      data: {
        ...data,
        ...(startDate && { startDate: new Date(`${startDate}T00:00:00.000Z`) }),
        ...(endDate && { endDate: new Date(`${endDate}T00:00:00.000Z`) }),
      },
    });
  }

  async removeProject(id: string, t: Tenant) {
    await this.findProject(id, t);
    const sold = await this.prisma.contract.count({
      where: { apartment: { projectId: id } },
    });
    if (sold > 0) {
      throw new BadRequestException(
        "Loyihada shartnomalar mavjud — o'chirib bo'lmaydi. Statusni o'zgartiring.",
      );
    }
    return this.prisma.project.delete({ where: { id } });
  }

  /**
   * Interaktiv Shaxmatka: bloklar -> qavatlar (yuqoridan pastga) -> xonadonlar.
   * Ranglar: FREE=yashil, BOOKED=sariq, SOLD=qizil.
   */
  async chessboard(projectId: string, t: Tenant, blockId?: string) {
    const project = await this.prisma.project.findFirstOrThrow({
      where: { id: projectId, ...t.scope },
      select: { id: true, name: true },
    });

    const blocks = await this.prisma.block.findMany({
      where: { projectId, ...(blockId && { id: blockId }) },
      orderBy: { name: 'asc' },
      include: {
        floors: {
          orderBy: { number: 'desc' },
          include: {
            apartments: {
              orderBy: [{ entrance: 'asc' }, { number: 'asc' }],
              select: {
                id: true,
                number: true,
                entrance: true,
                rooms: true,
                area: true,
                pricePerM2: true,
                status: true,
                bookings: {
                  where: { status: 'ACTIVE' },
                  select: {
                    id: true,
                    expiresAt: true,
                    client: { select: { fullName: true } },
                    user: { select: { fullName: true } },
                  },
                  take: 1,
                },
              },
            },
          },
        },
      },
    });

    const summary: Record<string, number> = {
      FREE: 0,
      BOOKED: 0,
      SOLD: 0,
      NOT_FOR_SALE: 0,
    };
    const result = blocks.map((b) => ({
      id: b.id,
      name: b.name,
      floorsCount: b.floorsCount,
      entrancesCount: b.entrancesCount,
      floors: b.floors.map((f) => ({
        id: f.id,
        number: f.number,
        apartments: f.apartments.map(({ bookings, ...a }) => {
          summary[a.status]++;
          return {
            ...a,
            totalPrice: D(a.area).mul(a.pricePerM2).toFixed(2),
            booking: bookings[0] ?? null,
          };
        }),
      })),
    }));

    // Xonadon narxlari faqat so'mda
    return { project: { ...project, company: { currency: SALE_CURRENCY } }, summary, blocks: result };
  }

  // ======================= BLOKLAR =======================

  async createBlock(dto: CreateBlockDto, t: Tenant) {
    const project = await this.prisma.project.findFirstOrThrow({
      where: { id: dto.projectId, ...t.scope },
    });
    const entrances = dto.entrancesCount ?? 1;

    return this.prisma.$transaction(async (tx) => {
      const block = await tx.block.create({
        data: {
          projectId: project.id,
          name: dto.name,
          floorsCount: dto.floorsCount,
          entrancesCount: entrances,
        },
      });
      await tx.floor.createMany({
        data: Array.from({ length: dto.floorsCount }, (_, i) => ({
          blockId: block.id,
          number: i + 1,
        })),
      });

      let apartmentsCount = 0;
      if (dto.generate) {
        const g = dto.generate;
        const floors = await tx.floor.findMany({ where: { blockId: block.id } });
        const floorByNumber = new Map(floors.map((f) => [f.number, f.id]));
        const startFloor = g.startFloor ?? 1;
        const data: Prisma.ApartmentCreateManyInput[] = [];
        let num = 1;
        for (let e = 1; e <= entrances; e++) {
          for (let f = startFloor; f <= dto.floorsCount; f++) {
            const layouts = g.layouts?.length
              ? g.layouts
              : [{ rooms: g.rooms, area: g.area, pricePerM2: g.pricePerM2, quantity: g.perFloor }];
            for (const layout of layouts) {
              for (let k = 0; k < layout.quantity; k++) {
                data.push({
                  companyId: project.companyId,
                  projectId: project.id,
                  blockId: block.id,
                  floorId: floorByNumber.get(f)!,
                  entrance: e,
                  number: String(num++),
                  rooms: layout.rooms,
                  area: layout.area,
                  pricePerM2: layout.pricePerM2,
                });
              }
            }
          }
        }
        apartmentsCount = (await tx.apartment.createMany({ data })).count;
      }
      return { ...block, apartmentsCount };
    });
  }

  async findBlock(id: string, t: Tenant) {
    return this.prisma.block.findFirstOrThrow({
      where: { id, project: t.scope },
      include: { floors: { orderBy: { number: 'asc' } }, project: true },
    });
  }

  async updateBlock(id: string, dto: UpdateBlockDto, t: Tenant) {
    const block = await this.findBlock(id, t);
    return this.prisma.$transaction(async (tx) => {
      if (dto.floorsCount !== undefined && dto.floorsCount !== block.floorsCount) {
        if (dto.floorsCount < block.floorsCount) {
          const busyFloor = await tx.floor.findFirst({
            where: { blockId: id, number: { gt: dto.floorsCount }, apartments: { some: {} } },
          });
          if (busyFloor) throw new BadRequestException("O'chiriladigan qavatlarda xonadonlar bor");
          await tx.floor.deleteMany({ where: { blockId: id, number: { gt: dto.floorsCount } } });
        } else {
          const existing = new Set(block.floors.map((floor) => floor.number));
          await tx.floor.createMany({
            data: Array.from({ length: dto.floorsCount }, (_, i) => i + 1)
              .filter((number) => !existing.has(number))
              .map((number) => ({ blockId: id, number })),
          });
        }
      }
      const { floorsCount, ...data } = dto;
      return tx.block.update({
        where: { id },
        data: { ...data, ...(floorsCount !== undefined && { floorsCount }) },
      });
    });
  }

  async removeBlock(id: string, t: Tenant) {
    await this.findBlock(id, t);
    const busy = await this.prisma.apartment.count({
      where: { blockId: id, status: { in: ['BOOKED', 'SOLD'] } },
    });
    if (busy) {
      throw new BadRequestException("Blokda bron/sotilgan xonadonlar bor — o'chirib bo'lmaydi");
    }
    return this.prisma.block.delete({ where: { id } });
  }

  /** Blok bo'yicha m2 narxini ommaviy o'zgartirish (faqat bo'sh xonadonlar) */
  async bulkPrice(blockId: string, dto: BulkPriceDto, t: Tenant) {
    await this.findBlock(blockId, t);
    const res = await this.prisma.apartment.updateMany({
      where: {
        blockId,
        status: ApartmentStatus.FREE,
        ...(dto.rooms !== undefined && { rooms: dto.rooms }),
        floor: {
          number: {
            ...(dto.floorFrom !== undefined && { gte: dto.floorFrom }),
            ...(dto.floorTo !== undefined && { lte: dto.floorTo }),
          },
        },
      },
      data: { pricePerM2: dto.pricePerM2 },
    });
    return { updated: res.count };
  }

  // ======================= XONADONLAR =======================

  async createApartment(dto: CreateApartmentDto, t: Tenant) {
    const block = await this.findBlock(dto.blockId, t);
    const floor = block.floors.find((f) => f.number === dto.floor);
    if (!floor) throw new BadRequestException(`Blokda ${dto.floor}-qavat yo'q`);
    return this.prisma.apartment.create({
      data: {
        companyId: block.project.companyId,
        projectId: block.projectId,
        blockId: block.id,
        floorId: floor.id,
        entrance: dto.entrance ?? 1,
        number: dto.number,
        rooms: dto.rooms,
        area: dto.area,
        pricePerM2: dto.pricePerM2,
      },
    });
  }

  async findApartments(q: ApartmentQueryDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.ApartmentWhereInput = {
      ...t.scope,
      ...(q.projectId && { projectId: q.projectId }),
      ...(q.blockId && { blockId: q.blockId }),
      ...(q.status && { status: q.status }),
      ...(q.rooms !== undefined && { rooms: q.rooms }),
      ...(q.floor !== undefined && { floor: { number: q.floor } }),
      ...(q.search && { number: { contains: q.search } }),
    };
    const [items, total] = await Promise.all([
      this.prisma.apartment.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: [{ blockId: 'asc' }, { number: 'asc' }],
        include: {
          block: { select: { name: true } },
          floor: { select: { number: true } },
          project: { select: { name: true } },
        },
      }),
      this.prisma.apartment.count({ where }),
    ]);
    return paged(items, total, p);
  }

  findApartment(id: string, t: Tenant) {
    return this.prisma.apartment.findFirstOrThrow({
      where: { id, ...t.scope },
      include: {
        project: { select: { id: true, name: true } },
        block: { select: { id: true, name: true } },
        floor: { select: { number: true } },
        bookings: {
          orderBy: { createdAt: 'desc' },
          take: 5,
          include: { client: { select: { fullName: true, phone: true } } },
        },
        contracts: {
          where: { status: { not: 'CANCELLED' } },
          select: { id: true, number: true, status: true, client: { select: { fullName: true } } },
        },
      },
    });
  }

  async updateApartment(id: string, dto: UpdateApartmentDto, t: Tenant) {
    const apt = await this.findApartment(id, t);
    if (dto.status) {
      const manual: ApartmentStatus[] = [ApartmentStatus.FREE, ApartmentStatus.NOT_FOR_SALE];
      if (!manual.includes(dto.status) || !manual.includes(apt.status)) {
        throw new BadRequestException(
          "Statusni faqat Bo'sh <-> Sotuvda emas o'rtasida qo'lda o'zgartirish mumkin",
        );
      }
    }
    if ((dto.area || dto.pricePerM2) && apt.status === ApartmentStatus.SOLD) {
      throw new BadRequestException("Sotilgan xonadon narxi/maydonini o'zgartirib bo'lmaydi");
    }
    return this.prisma.apartment.update({ where: { id }, data: dto });
  }

  async removeApartment(id: string, t: Tenant) {
    const apt = await this.findApartment(id, t);
    if (apt.status === ApartmentStatus.SOLD || apt.status === ApartmentStatus.BOOKED) {
      throw new BadRequestException("Bron/sotilgan xonadonni o'chirib bo'lmaydi");
    }
    return this.prisma.apartment.delete({ where: { id } });
  }
}
