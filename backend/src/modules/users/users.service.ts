import { ForbiddenException, Injectable } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { Prisma } from '../../generated/prisma/client.js';
import { Role } from '../../generated/prisma/enums.js';
import { paged, paginate } from '../../common/dto/pagination.dto.js';
import { Tenant } from '../../common/tenant.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateUserDto, UpdateUserDto, UserQueryDto } from './users.dto.js';

const userSelect = {
  id: true,
  companyId: true,
  fullName: true,
  login: true,
  phone: true,
  role: true,
  isActive: true,
  telegramChatId: true,
  lastLoginAt: true,
  createdAt: true,
  company: { select: { id: true, name: true } },
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserDto, t: Tenant) {
    this.assertRoleAllowed(dto.role, t);
    const companyId =
      dto.role === Role.SUPER_ADMIN
        ? null
        : t.isSuperAdmin
          ? (dto.companyId ?? t.requiredCompanyId)
          : t.requiredCompanyId;

    const { password, companyId: _c, ...rest } = dto;
    return this.prisma.user.create({
      data: {
        ...rest,
        login: dto.login.trim().toLowerCase(),
        companyId,
        passwordHash: await bcrypt.hash(password, 10),
      },
      select: userSelect,
    });
  }

  async findAll(q: UserQueryDto, t: Tenant) {
    const p = paginate(q);
    const where: Prisma.UserWhereInput = {
      ...t.scope,
      ...(q.role && { role: q.role }),
      ...(q.search && {
        OR: [
          { fullName: { contains: q.search, mode: 'insensitive' } },
          { login: { contains: q.search, mode: 'insensitive' } },
          { phone: { contains: q.search } },
        ],
      }),
    };
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: userSelect,
        skip: p.skip,
        take: p.take,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);
    return paged(items, total, p);
  }

  findOne(id: string, t: Tenant) {
    return this.prisma.user.findFirstOrThrow({
      where: { id, ...t.scope },
      select: userSelect,
    });
  }

  async update(id: string, dto: UpdateUserDto, t: Tenant) {
    const user = await this.findOne(id, t);
    if (dto.role) this.assertRoleAllowed(dto.role, t);
    if (user.role === Role.SUPER_ADMIN && !t.isSuperAdmin) {
      throw new ForbiddenException();
    }
    const { password, ...rest } = dto;
    const data: Prisma.UserUpdateInput = { ...rest };
    if (password) data.passwordHash = await bcrypt.hash(password, 10);

    const updated = await this.prisma.user.update({
      where: { id },
      data,
      select: userSelect,
    });
    // Parol o'zgarsa yoki bloklansa — barcha sessiyalar yopiladi
    if (password || dto.isActive === false) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return updated;
  }

  /** O'chirish o'rniga bloklash (audit tarixini saqlash uchun) */
  async deactivate(id: string, t: Tenant) {
    if (id === t.user.id) {
      throw new ForbiddenException("O'zingizni bloklay olmaysiz");
    }
    return this.update(id, { isActive: false }, t);
  }

  private assertRoleAllowed(role: Role, t: Tenant) {
    if (role === Role.SUPER_ADMIN && !t.isSuperAdmin) {
      throw new ForbiddenException('SuperAdmin yaratish huquqi yoʻq');
    }
  }
}
