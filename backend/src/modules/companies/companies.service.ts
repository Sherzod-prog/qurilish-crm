import { ForbiddenException, Injectable } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { Role } from '../../generated/prisma/enums.js';
import { PaginationDto, paged, paginate } from '../../common/dto/pagination.dto.js';
import { Tenant } from '../../common/tenant.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateCompanyDto, UpdateCompanyDto } from './companies.dto.js';

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCompanyDto) {
    const { director, ...data } = dto;
    return this.prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: { ...data, directorName: data.directorName ?? director?.fullName },
      });
      if (director) {
        await tx.user.create({
          data: {
            companyId: company.id,
            fullName: director.fullName,
            login: director.login.trim().toLowerCase(),
            phone: director.phone,
            passwordHash: await bcrypt.hash(director.password, 10),
            role: Role.DIRECTOR,
          },
        });
      }
      return company;
    });
  }

  async findAll(q: PaginationDto) {
    const p = paginate(q);
    const where = q.search
      ? {
          OR: [
            { name: { contains: q.search, mode: 'insensitive' as const } },
            { inn: { contains: q.search } },
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      this.prisma.company.findMany({
        where,
        skip: p.skip,
        take: p.take,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { users: true, projects: true } } },
      }),
      this.prisma.company.count({ where }),
    ]);
    return paged(items, total, p);
  }

  async findOne(id: string, t: Tenant) {
    this.assertAccess(id, t);
    return this.prisma.company.findUniqueOrThrow({
      where: { id },
      include: { _count: { select: { users: true, projects: true, contracts: true } } },
    });
  }

  async update(id: string, dto: UpdateCompanyDto, t: Tenant) {
    this.assertAccess(id, t);
    const { director: _ignored, ...data } = dto;
    if (!t.isSuperAdmin) {
      // Direktor statusni o'zgartira olmaydi
      delete data.status;
    }
    return this.prisma.company.update({ where: { id }, data });
  }

  remove(id: string) {
    return this.prisma.company.delete({ where: { id } });
  }

  private assertAccess(id: string, t: Tenant) {
    if (!t.isSuperAdmin && t.user.companyId !== id) {
      throw new ForbiddenException('Boshqa kompaniya maʼlumotlariga ruxsat yoʻq');
    }
  }
}
