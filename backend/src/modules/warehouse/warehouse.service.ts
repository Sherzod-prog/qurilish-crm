import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import {
  MovementType,
  RequestStatus,
  Role,
  TransactionType,
} from '../../generated/prisma/enums.js';
import { PaginationDto, paged, paginate } from '../../common/dto/pagination.dto.js';
import { Tenant } from '../../common/tenant.js';
import { PrismaTx } from '../../common/types.js';
import { D } from '../../common/utils/money.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  CreateEstimateDto,
  CreateMaterialDto,
  CreateMovementDto,
  CreateRequestDto,
  CreateSupplierDto,
  CreateWarehouseDto,
  MovementQueryDto,
  ReconciliationQueryDto,
  RequestQueryDto,
  ReviewRequestDto,
  UpdateEstimateDto,
  UpdateMaterialDto,
  UpdateSupplierDto,
  UpdateWarehouseDto,
} from './warehouse.dto.js';

@Injectable()
export class WarehouseService {
  constructor(private readonly prisma: PrismaService) {}

  // ======================= MATERIALLAR =======================

  createMaterial(dto: CreateMaterialDto, t: Tenant) {
    return this.prisma.material.create({ data: { ...dto, companyId: t.requiredCompanyId } });
  }

  async findMaterials(q: PaginationDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.MaterialWhereInput = {
      ...t.scope,
      ...(q.search && { name: { contains: q.search, mode: 'insensitive' } }),
    };
    const [items, total] = await Promise.all([
      this.prisma.material.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: { name: 'asc' },
        include: { stocks: { select: { warehouseId: true, quantity: true } } },
      }),
      this.prisma.material.count({ where }),
    ]);
    return paged(
      items.map((m) => ({
        ...m,
        totalQuantity: m.stocks.reduce((s, x) => s.add(x.quantity), D(0)),
      })),
      total,
      p,
    );
  }

  async updateMaterial(id: string, dto: UpdateMaterialDto, t: Tenant) {
    await this.prisma.material.findFirstOrThrow({ where: { id, ...t.scope } });
    return this.prisma.material.update({ where: { id }, data: dto });
  }

  async removeMaterial(id: string, t: Tenant) {
    await this.prisma.material.findFirstOrThrow({ where: { id, ...t.scope } });
    return this.prisma.material.delete({ where: { id } });
  }

  // ======================= POSTAVSHIKLAR =======================

  createSupplier(dto: CreateSupplierDto, t: Tenant) {
    return this.prisma.supplier.create({ data: { ...dto, companyId: t.requiredCompanyId } });
  }

  async findSuppliers(q: PaginationDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.SupplierWhereInput = {
      ...t.scope,
      ...(q.search && {
        OR: [
          { name: { contains: q.search, mode: 'insensitive' } },
          { inn: { contains: q.search } },
        ],
      }),
    };
    const [items, total] = await Promise.all([
      this.prisma.supplier.findMany({ where, skip: p.skip, take: p.take, orderBy: { name: 'asc' } }),
      this.prisma.supplier.count({ where }),
    ]);
    return paged(items, total, p);
  }

  async updateSupplier(id: string, dto: UpdateSupplierDto, t: Tenant) {
    await this.prisma.supplier.findFirstOrThrow({ where: { id, ...t.scope } });
    return this.prisma.supplier.update({ where: { id }, data: dto });
  }

  /**
   * Akt-sverka: postavshikdan olingan materiallar summasi va unga qilingan to'lovlar.
   * Musbat qoldiq — kompaniyaning postavshikka qarzi.
   */
  async reconciliation(supplierId: string, q: ReconciliationQueryDto, t: Tenant) {
    const supplier = await this.prisma.supplier.findFirstOrThrow({ where: { id: supplierId, ...t.scope } });
    const range = (q.from || q.to) && {
      ...(q.from && { gte: new Date(q.from) }),
      ...(q.to && { lte: new Date(q.to) }),
    };
    const [deliveries, payments] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where: { supplierId, type: MovementType.IN, ...(range && { date: range }) },
        orderBy: { date: 'asc' },
        include: { material: { select: { name: true, unit: true } } },
      }),
      this.prisma.transaction.findMany({
        where: {
          supplierId,
          type: TransactionType.EXPENSE,
          isCancelled: false,
          ...(range && { date: range }),
        },
        orderBy: { date: 'asc' },
        select: { id: true, date: true, amount: true, currency: true, description: true },
      }),
    ]);

    const totals: Record<string, { delivered: string; paid: string; balance: string }> = {};
    const add = (cur: string, key: 'delivered' | 'paid', v: Prisma.Decimal) => {
      const row = totals[cur] ?? { delivered: '0', paid: '0', balance: '0' };
      row[key] = D(row[key]).add(v).toFixed(2);
      row.balance = D(row.delivered).sub(row.paid).toFixed(2);
      totals[cur] = row;
    };
    const lines = [
      ...deliveries.map((d) => {
        const sum = D(d.quantity).mul(d.unitPrice ?? 0);
        add(d.currency ?? 'USD', 'delivered', sum);
        return {
          date: d.date,
          kind: 'DELIVERY' as const,
          description: `${d.material.name}: ${d.quantity} ${d.material.unit} × ${d.unitPrice ?? 0}`,
          amount: sum.toFixed(2),
          currency: d.currency,
        };
      }),
      ...payments.map((pm) => {
        add(pm.currency, 'paid', pm.amount);
        return {
          date: pm.date,
          kind: 'PAYMENT' as const,
          description: pm.description ?? "To'lov",
          amount: pm.amount.toFixed(2),
          currency: pm.currency,
        };
      }),
    ].sort((a, b) => a.date.getTime() - b.date.getTime());

    return { supplier, lines, totals };
  }

  // ======================= OMBORLAR =======================

  createWarehouse(dto: CreateWarehouseDto, t: Tenant) {
    return this.prisma.warehouse.create({ data: { ...dto, companyId: t.requiredCompanyId } });
  }

  findWarehouses(t: Tenant) {
    return this.prisma.warehouse.findMany({
      where: t.scope,
      orderBy: { name: 'asc' },
      include: { project: { select: { id: true, name: true } } },
    });
  }

  async updateWarehouse(id: string, dto: UpdateWarehouseDto, t: Tenant) {
    await this.prisma.warehouse.findFirstOrThrow({ where: { id, ...t.scope } });
    return this.prisma.warehouse.update({ where: { id }, data: dto });
  }

  /** Ombordagi qoldiqlar */
  async stock(warehouseId: string, t: Tenant) {
    const wh = await this.prisma.warehouse.findFirstOrThrow({ where: { id: warehouseId, ...t.scope } });
    const items = await this.prisma.stockBalance.findMany({
      where: { warehouseId },
      include: { material: true },
      orderBy: { material: { name: 'asc' } },
    });
    return { warehouse: wh, items };
  }

  // ======================= KIRIM / CHIQIM =======================

  async createMovement(dto: CreateMovementDto, t: Tenant) {
    const companyId = t.requiredCompanyId;
    if (dto.type === MovementType.IN && !dto.supplierId) {
      throw new BadRequestException('Kirim uchun postavshik (supplierId) majburiy');
    }
    if (dto.type === MovementType.OUT && !dto.projectId) {
      throw new BadRequestException('Chiqim uchun obyekt (projectId) majburiy');
    }
    if (dto.type !== MovementType.ADJUSTMENT && dto.items.some((i) => i.quantity <= 0)) {
      throw new BadRequestException("Miqdor musbat bo'lishi kerak");
    }
    if (dto.overrideLimit && !t.hasRole(Role.DIRECTOR)) {
      throw new ForbiddenException('Smeta limitidan oshirishga faqat direktor ruxsat beradi');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.warehouse.findFirstOrThrow({ where: { id: dto.warehouseId, companyId } });
      if (dto.supplierId) await tx.supplier.findFirstOrThrow({ where: { id: dto.supplierId, companyId } });
      if (dto.projectId) await tx.project.findFirstOrThrow({ where: { id: dto.projectId, companyId } });

      const movements = [];
      for (const item of dto.items) {
        await tx.material.findFirstOrThrow({ where: { id: item.materialId, companyId } });
        if (dto.type === MovementType.OUT && !dto.overrideLimit) {
          await this.assertEstimateLimit(tx, dto.projectId!, item.materialId, item.quantity);
        }
        await this.changeStock(tx, dto.warehouseId, item.materialId, dto.type, item.quantity);
        movements.push(
          await tx.stockMovement.create({
            data: {
              companyId,
              warehouseId: dto.warehouseId,
              materialId: item.materialId,
              type: dto.type,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              currency: dto.currency,
              supplierId: dto.supplierId,
              projectId: dto.projectId,
              userId: t.user.id,
              note: dto.note,
              date: dto.date ? new Date(dto.date) : new Date(),
            },
          }),
        );
      }
      return movements;
    });
  }

  async findMovements(q: MovementQueryDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.StockMovementWhereInput = {
      ...t.scope,
      ...(q.warehouseId && { warehouseId: q.warehouseId }),
      ...(q.materialId && { materialId: q.materialId }),
      ...(q.supplierId && { supplierId: q.supplierId }),
      ...(q.projectId && { projectId: q.projectId }),
      ...(q.type && { type: q.type }),
      ...((q.from || q.to) && {
        date: { ...(q.from && { gte: new Date(q.from) }), ...(q.to && { lte: new Date(q.to) }) },
      }),
    };
    const [items, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: { date: 'desc' },
        include: {
          material: { select: { name: true, unit: true } },
          warehouse: { select: { name: true } },
          supplier: { select: { name: true } },
          project: { select: { name: true } },
          user: { select: { fullName: true } },
        },
      }),
      this.prisma.stockMovement.count({ where }),
    ]);
    return paged(items, total, p);
  }

  // ======================= ZAYAVKALAR =======================

  async createRequest(dto: CreateRequestDto, t: Tenant) {
    const companyId = t.requiredCompanyId;
    await this.prisma.project.findFirstOrThrow({ where: { id: dto.projectId, companyId } });
    const count = await this.prisma.material.count({
      where: { companyId, id: { in: dto.items.map((i) => i.materialId) } },
    });
    if (count !== new Set(dto.items.map((i) => i.materialId)).size) {
      throw new BadRequestException('Material topilmadi');
    }
    return this.prisma.materialRequest.create({
      data: {
        companyId,
        projectId: dto.projectId,
        createdById: t.user.id,
        note: dto.note,
        items: { create: dto.items },
      },
      include: { items: { include: { material: true } } },
    });
  }

  async findRequests(q: RequestQueryDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.MaterialRequestWhereInput = {
      ...t.scope,
      ...(t.user.role === Role.FOREMAN && { createdById: t.user.id }),
      ...(q.status && { status: q.status }),
      ...(q.projectId && { projectId: q.projectId }),
    };
    const [items, total] = await Promise.all([
      this.prisma.materialRequest.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: { createdAt: 'desc' },
        include: {
          project: { select: { name: true } },
          createdBy: { select: { fullName: true } },
          approvedBy: { select: { fullName: true } },
          items: { include: { material: { select: { name: true, unit: true } } } },
        },
      }),
      this.prisma.materialRequest.count({ where }),
    ]);
    return paged(items, total, p);
  }

  async reviewRequest(id: string, dto: ReviewRequestDto, t: Tenant) {
    const req = await this.prisma.materialRequest.findFirstOrThrow({ where: { id, ...t.scope } });
    if (req.status !== RequestStatus.PENDING) {
      throw new BadRequestException("Zayavka allaqachon ko'rib chiqilgan");
    }
    return this.prisma.materialRequest.update({
      where: { id },
      data: {
        status: dto.status,
        approvedById: t.user.id,
        ...(dto.note && { note: [req.note, dto.note].filter(Boolean).join('\n') }),
      },
    });
  }

  /** Tasdiqlangan zayavka bo'yicha ombordan obyektga material berish */
  async issueRequest(id: string, warehouseId: string, t: Tenant) {
    return this.prisma.$transaction(async (tx) => {
      const req = await tx.materialRequest.findFirstOrThrow({
        where: { id, ...t.scope },
        include: { items: true },
      });
      if (req.status !== RequestStatus.APPROVED) {
        throw new BadRequestException('Faqat tasdiqlangan zayavka bo‘yicha material beriladi');
      }
      await tx.warehouse.findFirstOrThrow({ where: { id: warehouseId, companyId: req.companyId } });
      for (const item of req.items) {
        await this.assertEstimateLimit(tx, req.projectId, item.materialId, item.quantity);
        await this.changeStock(tx, warehouseId, item.materialId, MovementType.OUT, item.quantity);
        await tx.stockMovement.create({
          data: {
            companyId: req.companyId,
            warehouseId,
            materialId: item.materialId,
            type: MovementType.OUT,
            quantity: item.quantity,
            projectId: req.projectId,
            requestId: req.id,
            userId: t.user.id,
            note: `Zayavka bo'yicha`,
          },
        });
      }
      return tx.materialRequest.update({
        where: { id },
        data: { status: RequestStatus.ISSUED },
      });
    });
  }

  // ======================= SMETA =======================

  async createEstimate(dto: CreateEstimateDto, t: Tenant) {
    const companyId = t.requiredCompanyId;
    await this.prisma.project.findFirstOrThrow({ where: { id: dto.projectId, companyId } });
    await this.prisma.material.findFirstOrThrow({ where: { id: dto.materialId, companyId } });
    if (dto.floorId) {
      await this.prisma.floor.findFirstOrThrow({
        where: { id: dto.floorId, block: { projectId: dto.projectId } },
      });
    }
    return this.prisma.estimateItem.create({ data: { ...dto, companyId } });
  }

  async updateEstimate(id: string, dto: UpdateEstimateDto, t: Tenant) {
    await this.prisma.estimateItem.findFirstOrThrow({ where: { id, ...t.scope } });
    return this.prisma.estimateItem.update({ where: { id }, data: dto });
  }

  async removeEstimate(id: string, t: Tenant) {
    await this.prisma.estimateItem.findFirstOrThrow({ where: { id, ...t.scope } });
    return this.prisma.estimateItem.delete({ where: { id } });
  }

  /** Smeta va haqiqiy sarf (reja/fakt) — obyekt bo'yicha */
  async estimateReport(projectId: string, t: Tenant) {
    const project = await this.prisma.project.findFirstOrThrow({ where: { id: projectId, ...t.scope } });
    const [items, used] = await Promise.all([
      this.prisma.estimateItem.findMany({
        where: { projectId },
        include: {
          material: { select: { id: true, name: true, unit: true } },
          floor: { select: { number: true, block: { select: { name: true } } } },
        },
      }),
      this.prisma.stockMovement.groupBy({
        by: ['materialId'],
        where: { projectId, type: MovementType.OUT },
        _sum: { quantity: true },
      }),
    ]);

    const byMaterial = new Map<
      string,
      { material: { id: string; name: string; unit: string }; planned: Prisma.Decimal; plannedCost: Prisma.Decimal }
    >();
    for (const it of items) {
      const row = byMaterial.get(it.materialId) ?? { material: it.material, planned: D(0), plannedCost: D(0) };
      row.planned = row.planned.add(it.quantity);
      row.plannedCost = row.plannedCost.add(D(it.quantity).mul(it.unitPrice ?? 0));
      byMaterial.set(it.materialId, row);
    }
    const summary = [...byMaterial.values()].map((r) => {
      const usedQty = D(used.find((u) => u.materialId === r.material.id)?._sum.quantity);
      return {
        ...r,
        used: usedQty,
        remaining: r.planned.sub(usedQty),
        usedPercent: r.planned.gt(0) ? +usedQty.div(r.planned).mul(100).toFixed(1) : 0,
        exceeded: usedQty.gt(r.planned),
      };
    });
    return { project, items, summary };
  }

  // ======================= YORDAMCHI =======================

  /** Qoldiqni atomar o'zgartirish: chiqimda manfiyga tushishga yo'l qo'yilmaydi */
  private async changeStock(
    tx: PrismaTx,
    warehouseId: string,
    materialId: string,
    type: MovementType,
    quantity: Prisma.Decimal | number,
  ) {
    const qty = D(quantity);
    await tx.stockBalance.upsert({
      where: { warehouseId_materialId: { warehouseId, materialId } },
      create: { warehouseId, materialId, quantity: 0 },
      update: {},
    });
    if (type === MovementType.IN || (type === MovementType.ADJUSTMENT && qty.gte(0))) {
      await tx.stockBalance.update({
        where: { warehouseId_materialId: { warehouseId, materialId } },
        data: { quantity: { increment: qty } },
      });
      return;
    }
    const dec = qty.abs();
    const res = await tx.stockBalance.updateMany({
      where: { warehouseId, materialId, quantity: { gte: dec } },
      data: { quantity: { decrement: dec } },
    });
    if (res.count === 0) {
      const m = await tx.material.findUnique({ where: { id: materialId } });
      throw new BadRequestException(`Omborda "${m?.name}" yetarli emas`);
    }
  }

  private async assertEstimateLimit(
    tx: PrismaTx,
    projectId: string,
    materialId: string,
    quantity: Prisma.Decimal | number,
  ) {
    const planned = await tx.estimateItem.aggregate({
      where: { projectId, materialId },
      _sum: { quantity: true },
    });
    if (planned._sum.quantity === null) return; // Smetada yo'q — cheklov qo'llanmaydi
    const used = await tx.stockMovement.aggregate({
      where: { projectId, materialId, type: MovementType.OUT },
      _sum: { quantity: true },
    });
    const after = D(used._sum.quantity).add(quantity);
    if (after.gt(planned._sum.quantity)) {
      const m = await tx.material.findUnique({ where: { id: materialId } });
      throw new BadRequestException(
        `Smeta limiti oshib ketadi: "${m?.name}" reja ${planned._sum.quantity}, sarf ${after}. Direktor ruxsati kerak.`,
      );
    }
  }
}
