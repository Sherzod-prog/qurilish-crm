import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { WorkActStatus } from '../../generated/prisma/enums.js';
import { PaginationDto, paged, paginate } from '../../common/dto/pagination.dto.js';
import { Tenant } from '../../common/tenant.js';
import { D, round2 } from '../../common/utils/money.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  CreateContractorDto,
  CreateWorkActDto,
  UpdateContractorDto,
  UpdateWorkActDto,
  WorkActQueryDto,
} from './construction.dto.js';

@Injectable()
export class ConstructionService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- Pudratchilar / brigadalar ----------

  createContractor(dto: CreateContractorDto, t: Tenant) {
    return this.prisma.contractor.create({ data: { ...dto, companyId: t.requiredCompanyId } });
  }

  async findContractors(q: PaginationDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.ContractorWhereInput = {
      ...t.scope,
      ...(q.search && { name: { contains: q.search, mode: 'insensitive' } }),
    };
    const [items, total] = await Promise.all([
      this.prisma.contractor.findMany({ where, skip: p.skip, take: p.take, orderBy: { name: 'asc' } }),
      this.prisma.contractor.count({ where }),
    ]);
    return paged(items, total, p);
  }

  /** Pudratchi balansi: hisoblangan ish haqi (tasdiqlangan aktlar) va to'langan summa */
  async contractorBalance(id: string, t: Tenant) {
    const contractor = await this.prisma.contractor.findFirstOrThrow({ where: { id, ...t.scope } });
    const [accrued, paid] = await Promise.all([
      this.prisma.workAct.groupBy({
        by: ['currency'],
        where: { contractorId: id, status: { not: WorkActStatus.DRAFT } },
        _sum: { amount: true },
      }),
      this.prisma.transaction.groupBy({
        by: ['currency'],
        where: { contractorId: id, isCancelled: false, type: 'EXPENSE' },
        _sum: { amount: true },
      }),
    ]);
    const currencies = new Set([...accrued, ...paid].map((r) => r.currency));
    return {
      contractor,
      balances: [...currencies].map((currency) => {
        const a = D(accrued.find((r) => r.currency === currency)?._sum.amount);
        const p = D(paid.find((r) => r.currency === currency)?._sum.amount);
        return { currency, accrued: a, paid: p, debt: a.sub(p) };
      }),
    };
  }

  async updateContractor(id: string, dto: UpdateContractorDto, t: Tenant) {
    await this.prisma.contractor.findFirstOrThrow({ where: { id, ...t.scope } });
    return this.prisma.contractor.update({ where: { id }, data: dto });
  }

  // ---------- Bajarilgan ishlar (Forma-2) ----------

  async createWorkAct(dto: CreateWorkActDto, t: Tenant) {
    const companyId = t.requiredCompanyId;
    const [company] = await Promise.all([
      this.prisma.company.findUniqueOrThrow({ where: { id: companyId } }),
      this.prisma.contractor.findFirstOrThrow({ where: { id: dto.contractorId, companyId } }),
      this.prisma.project.findFirstOrThrow({ where: { id: dto.projectId, companyId } }),
    ]);
    return this.prisma.workAct.create({
      data: {
        ...dto,
        companyId,
        currency: dto.currency ?? company.currency,
        amount: round2(D(dto.volume).mul(dto.unitPrice)),
      },
    });
  }

  async findWorkActs(q: WorkActQueryDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.WorkActWhereInput = {
      ...t.scope,
      ...(q.contractorId && { contractorId: q.contractorId }),
      ...(q.projectId && { projectId: q.projectId }),
      ...(q.status && { status: q.status }),
      ...(q.search && { title: { contains: q.search, mode: 'insensitive' } }),
    };
    const [items, total] = await Promise.all([
      this.prisma.workAct.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: { date: 'desc' },
        include: {
          contractor: { select: { name: true } },
          project: { select: { name: true } },
        },
      }),
      this.prisma.workAct.count({ where }),
    ]);
    return paged(items, total, p);
  }

  async updateWorkAct(id: string, dto: UpdateWorkActDto, t: Tenant) {
    const act = await this.prisma.workAct.findFirstOrThrow({ where: { id, ...t.scope } });
    if (act.status !== WorkActStatus.DRAFT) {
      throw new BadRequestException("Tasdiqlangan aktni o'zgartirib bo'lmaydi");
    }
    const volume = dto.volume ?? act.volume;
    const unitPrice = dto.unitPrice ?? act.unitPrice;
    return this.prisma.workAct.update({
      where: { id },
      data: { ...dto, amount: round2(D(volume).mul(unitPrice)) },
    });
  }

  /** Aktni tasdiqlash — shundan so'ng pudratchiga ish haqi hisoblanadi va kassadan to'lash mumkin */
  async approveWorkAct(id: string, t: Tenant) {
    const act = await this.prisma.workAct.findFirstOrThrow({ where: { id, ...t.scope } });
    if (act.status !== WorkActStatus.DRAFT) throw new BadRequestException('Akt allaqachon tasdiqlangan');
    return this.prisma.workAct.update({ where: { id }, data: { status: WorkActStatus.APPROVED } });
  }

  async removeWorkAct(id: string, t: Tenant) {
    const act = await this.prisma.workAct.findFirstOrThrow({ where: { id, ...t.scope } });
    if (act.status !== WorkActStatus.DRAFT) throw new BadRequestException("Faqat qoralama aktni o'chirish mumkin");
    return this.prisma.workAct.delete({ where: { id } });
  }
}
