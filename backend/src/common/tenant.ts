import { BadRequestException } from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { AuthUser } from './types.js';

/**
 * So'rov konteksti: kim so'rov yubordi va qaysi kompaniya (tenant) doirasida.
 * Oddiy xodim uchun companyId har doim o'z kompaniyasi.
 * SuperAdmin `x-company-id` sarlavhasi orqali istalgan kompaniyani tanlaydi
 * (bo'lmasa — barcha kompaniyalar bo'yicha o'qiydi).
 */
export class Tenant {
  constructor(
    readonly user: AuthUser,
    readonly companyId: string | undefined,
  ) {}

  get isSuperAdmin() {
    return this.user.role === Role.SUPER_ADMIN;
  }

  /** Yozish amallari uchun aniq kompaniya kerak */
  get requiredCompanyId(): string {
    if (!this.companyId) {
      throw new BadRequestException(
        'Kompaniya tanlanmagan: SuperAdmin uchun "x-company-id" sarlavhasi talab qilinadi',
      );
    }
    return this.companyId;
  }

  /** Prisma `where` uchun filtr */
  get scope(): { companyId?: string } {
    return this.companyId ? { companyId: this.companyId } : {};
  }

  hasRole(...roles: Role[]) {
    return this.isSuperAdmin || roles.includes(this.user.role);
  }
}
