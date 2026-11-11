import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from '../../generated/prisma/enums.js';
import { Tenant } from '../tenant.js';
import { AuthUser } from '../types.js';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser =>
    ctx.switchToHttp().getRequest().user,
);

/** Joriy foydalanuvchi va tenant (kompaniya) konteksti */
export const CurrentTenant = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Tenant => {
    const req = ctx.switchToHttp().getRequest();
    const user: AuthUser = req.user;
    if (user.role !== Role.SUPER_ADMIN) {
      return new Tenant(user, user.companyId ?? undefined);
    }
    const raw = req.headers['x-company-id'] ?? req.query?.companyId;
    const companyId =
      typeof raw === 'string' && UUID_RE.test(raw) ? raw : undefined;
    return new Tenant(user, companyId);
  },
);
