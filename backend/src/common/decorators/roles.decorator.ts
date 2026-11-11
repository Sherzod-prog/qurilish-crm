import { SetMetadata } from '@nestjs/common';
import { Role } from '../../generated/prisma/enums.js';

export const ROLES_KEY = 'roles';
/** Ruxsat etilgan rollar. SUPER_ADMIN har doim ruxsatga ega. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Tez-tez ishlatiladigan rol guruhlari (RBAC matritsasi) */
export const R = {
  DIRECTOR: [Role.DIRECTOR],
  SALES: [Role.DIRECTOR, Role.SALES_HEAD, Role.SALES_MANAGER],
  SALES_HEAD: [Role.DIRECTOR, Role.SALES_HEAD],
  SALES_AND_FINANCE: [
    Role.DIRECTOR,
    Role.SALES_HEAD,
    Role.SALES_MANAGER,
    Role.CASHIER,
  ],
  FINANCE: [Role.DIRECTOR, Role.CASHIER],
  WAREHOUSE: [Role.DIRECTOR, Role.WAREHOUSE],
  CONSTRUCTION: [Role.DIRECTOR, Role.WAREHOUSE, Role.FOREMAN],
} satisfies Record<string, Role[]>;
