import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '../../generated/prisma/client.js';
import { LeadSource, LeadStatus, Role } from '../../generated/prisma/enums.js';
import { paged, paginate } from '../../common/dto/pagination.dto.js';
import { Tenant } from '../../common/tenant.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  CreateLeadDto,
  CreateLeadTaskDto,
  ImportLeadsDto,
  LeadQueryDto,
  MoveLeadDto,
  UpdateLeadDto,
  WebhookLeadDto,
} from './leads.dto.js';

const leadInclude = {
  assignedTo: { select: { id: true, fullName: true } },
  project: { select: { id: true, name: true } },
  apartment: { select: { id: true, number: true } },
  tasks: { where: { status: 'OPEN' }, orderBy: { dueAt: 'asc' }, take: 3 },
} satisfies Prisma.LeadInclude;

/** "2026-11-27" kabi faqat sana kelsa ham Prisma DateTime uchun Date obyektiga o'giradi */
const toDate = (v?: string) => (v ? new Date(v) : undefined);

@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /** Sotuv menejeri faqat o'ziga biriktirilgan lidlarni ko'radi */
  private visibility(t: Tenant): Prisma.LeadWhereInput {
    return {
      ...t.scope,
      ...(t.user.role === Role.SALES_MANAGER && { assignedToId: t.user.id }),
    };
  }

  async create(dto: CreateLeadDto, t: Tenant) {
    const companyId = t.requiredCompanyId;
    const status = dto.status ?? LeadStatus.NEW;
    const assignedToId =
      t.user.role === Role.SALES_MANAGER ? t.user.id : dto.assignedToId;
    if (assignedToId) await this.assertManager(assignedToId, companyId);
    return this.prisma.lead.create({
      data: {
        ...dto,
        nextContactAt: toDate(dto.nextContactAt),
        status,
        assignedToId,
        companyId,
        position: await this.nextPosition(companyId, status),
      },
      include: leadInclude,
    });
  }

  async findAll(q: LeadQueryDto, t: Tenant) {
    const p = paginate(q);
    const where = this.buildWhere(q, t);
    const [items, total] = await Promise.all([
      this.prisma.lead.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: { createdAt: 'desc' },
        include: leadInclude,
      }),
      this.prisma.lead.count({ where }),
    ]);
    return paged(items, total, p);
  }

  /** Kanban doska: statuslar bo'yicha guruhlangan lidlar */
  async kanban(q: LeadQueryDto, t: Tenant) {
    const where = this.buildWhere({ ...q, status: undefined }, t);
    const leads = await this.prisma.lead.findMany({
      where,
      orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
      include: leadInclude,
      take: 2000,
    });
    return Object.values(LeadStatus).map((status) => {
      const items = leads.filter((l) => l.status === status);
      return { status, count: items.length, items };
    });
  }

  async findOne(id: string, t: Tenant) {
    return this.prisma.lead.findFirstOrThrow({
      where: { id, ...this.visibility(t) },
      include: {
        ...leadInclude,
        tasks: {
          orderBy: { createdAt: 'desc' },
          include: { user: { select: { fullName: true } } },
        },
        client: true,
      },
    });
  }

  async update(id: string, dto: UpdateLeadDto, t: Tenant) {
    const lead = await this.findOne(id, t);
    if (dto.assignedToId && dto.assignedToId !== lead.assignedToId) {
      if (t.user.role === Role.SALES_MANAGER) {
        throw new ForbiddenException('Lidni boshqa menejerga faqat sotuv boshligʻi oʻtkazadi');
      }
      await this.assertManager(dto.assignedToId, lead.companyId);
    }
    return this.prisma.lead.update({
      where: { id },
      data: { ...dto, nextContactAt: toDate(dto.nextContactAt) },
      include: leadInclude,
    });
  }

  /** Drag-and-drop: ustun ichida va ustunlar orasida tartibni saqlaydi */
  async move(id: string, dto: MoveLeadDto, t: Tenant) {
    const lead = await this.findOne(id, t);
    if (dto.status === LeadStatus.REJECTED && !dto.rejectReason && !lead.rejectReason) {
      throw new BadRequestException('Rad etish sababini kiriting');
    }
    return this.prisma.$transaction(async (tx) => {
      // Eski ustunda bo'shliqni yopish
      await tx.lead.updateMany({
        where: {
          companyId: lead.companyId,
          status: lead.status,
          position: { gt: lead.position },
        },
        data: { position: { decrement: 1 } },
      });
      // Yangi ustunda joy ochish
      await tx.lead.updateMany({
        where: {
          companyId: lead.companyId,
          status: dto.status,
          position: { gte: dto.position },
          id: { not: id },
        },
        data: { position: { increment: 1 } },
      });
      return tx.lead.update({
        where: { id },
        data: {
          status: dto.status,
          position: dto.position,
          ...(dto.rejectReason && { rejectReason: dto.rejectReason }),
        },
        include: leadInclude,
      });
    });
  }

  async remove(id: string, t: Tenant) {
    await this.findOne(id, t);
    return this.prisma.lead.delete({ where: { id } });
  }

  // -------------------- Import va Integratsiya --------------------

  async import(dto: ImportLeadsDto, t: Tenant) {
    const companyId = t.requiredCompanyId;
    let position = await this.nextPosition(companyId, LeadStatus.NEW);
    const managers = dto.autoAssign ? await this.managerLoad(companyId) : [];

    const data: Prisma.LeadCreateManyInput[] = dto.items.map((item) => {
      let assignedToId = item.assignedToId;
      if (!assignedToId && managers.length) {
        managers.sort((a, b) => a.load - b.load);
        managers[0].load++;
        assignedToId = managers[0].id;
      }
      return {
        ...item,
        source: item.source ?? LeadSource.EXCEL,
        status: LeadStatus.NEW,
        companyId,
        assignedToId,
        position: position++,
      };
    });
    const res = await this.prisma.lead.createMany({ data, skipDuplicates: true });
    return { imported: res.count };
  }

  async webhook(dto: WebhookLeadDto, secret: string | undefined) {
    const expected = this.config.get<string>('LEAD_WEBHOOK_SECRET');
    if (!expected || secret !== expected) {
      throw new UnauthorizedException('Webhook kaliti notoʻgʻri');
    }
    await this.prisma.company.findUniqueOrThrow({ where: { id: dto.companyId } });
    if (dto.externalId) {
      const exists = await this.prisma.lead.findFirst({
        where: { companyId: dto.companyId, externalId: dto.externalId },
      });
      if (exists) return { id: exists.id, duplicate: true };
    }
    const [manager] = (await this.managerLoad(dto.companyId)).sort((a, b) => a.load - b.load);
    const lead = await this.prisma.lead.create({
      data: {
        companyId: dto.companyId,
        fullName: dto.fullName,
        phone: dto.phone,
        source: dto.source ?? LeadSource.OTHER,
        externalId: dto.externalId,
        projectId: dto.projectId,
        lastComment: dto.comment,
        assignedToId: manager?.id,
        position: await this.nextPosition(dto.companyId, LeadStatus.NEW),
      },
    });
    return { id: lead.id, duplicate: false };
  }

  // -------------------- Vazifalar --------------------

  async addTask(leadId: string, dto: CreateLeadTaskDto, t: Tenant) {
    await this.findOne(leadId, t);
    const [task] = await this.prisma.$transaction([
      this.prisma.leadTask.create({
        data: { leadId, userId: t.user.id, note: dto.note, dueAt: dto.dueAt },
      }),
      this.prisma.lead.update({
        where: { id: leadId },
        data: { lastComment: dto.note, ...(dto.dueAt && { nextContactAt: dto.dueAt }) },
      }),
    ]);
    return task;
  }

  async updateTask(leadId: string, taskId: string, status: Prisma.LeadTaskUpdateInput['status'], t: Tenant) {
    await this.findOne(leadId, t);
    return this.prisma.leadTask.update({ where: { id: taskId, leadId }, data: { status } });
  }

  /** Menejer KPI: lidlar statuslari bo'yicha */
  async kpi(t: Tenant) {
    const rows = await this.prisma.lead.groupBy({
      by: ['assignedToId', 'status'],
      where: t.scope,
      _count: { _all: true },
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: rows.map((r) => r.assignedToId).filter((x): x is string => !!x) } },
      select: { id: true, fullName: true },
    });
    const map = new Map<string, { userId: string | null; fullName: string; total: number; byStatus: Record<string, number> }>();
    for (const r of rows) {
      const key = r.assignedToId ?? 'none';
      const entry = map.get(key) ?? {
        userId: r.assignedToId,
        fullName: users.find((u) => u.id === r.assignedToId)?.fullName ?? 'Biriktirilmagan',
        total: 0,
        byStatus: {},
      };
      entry.total += r._count._all;
      entry.byStatus[r.status] = r._count._all;
      map.set(key, entry);
    }
    return [...map.values()].map((e) => ({
      ...e,
      conversion: e.total ? +(((e.byStatus.SOLD ?? 0) / e.total) * 100).toFixed(1) : 0,
    }));
  }

  // -------------------- Yordamchi --------------------

  private buildWhere(q: LeadQueryDto, t: Tenant): Prisma.LeadWhereInput {
    return {
      ...this.visibility(t),
      ...(q.status && { status: q.status }),
      ...(q.source && { source: q.source }),
      ...(q.projectId && { projectId: q.projectId }),
      ...(q.assignedToId && t.user.role !== Role.SALES_MANAGER && { assignedToId: q.assignedToId }),
      ...(q.search && {
        OR: [
          { fullName: { contains: q.search, mode: 'insensitive' } },
          { phone: { contains: q.search } },
        ],
      }),
    };
  }

  private async nextPosition(companyId: string, status: LeadStatus) {
    const agg = await this.prisma.lead.aggregate({
      where: { companyId, status },
      _max: { position: true },
    });
    return (agg._max.position ?? -1) + 1;
  }

  private async assertManager(userId: string, companyId: string) {
    const u = await this.prisma.user.findFirst({
      where: {
        id: userId,
        companyId,
        isActive: true,
        role: { in: [Role.SALES_MANAGER, Role.SALES_HEAD, Role.DIRECTOR] },
      },
    });
    if (!u) throw new BadRequestException('Biriktiriladigan xodim topilmadi yoki sotuvchi emas');
  }

  /** Faol menejerlar va ulardagi ochiq lidlar soni (taqsimlash uchun) */
  private async managerLoad(companyId: string) {
    const managers = await this.prisma.user.findMany({
      where: { companyId, role: Role.SALES_MANAGER, isActive: true },
      select: {
        id: true,
        _count: {
          select: {
            assignedLeads: {
              where: { status: { notIn: [LeadStatus.SOLD, LeadStatus.REJECTED] } },
            },
          },
        },
      },
    });
    return managers.map((m) => ({ id: m.id, load: m._count.assignedLeads }));
  }
}
