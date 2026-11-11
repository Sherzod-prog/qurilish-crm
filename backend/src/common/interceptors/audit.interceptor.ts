import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthUser } from '../types.js';

const ACTIONS: Record<string, string> = {
  POST: 'CREATE',
  PUT: 'UPDATE',
  PATCH: 'UPDATE',
  DELETE: 'DELETE',
};

const SECRET_KEYS = ['password', 'passwordHash', 'refreshToken', 'token'];

function sanitize(body: unknown): unknown {
  if (!body || typeof body !== 'object') return body ?? null;
  if (Array.isArray(body)) return body.slice(0, 50).map(sanitize);
  return Object.fromEntries(
    Object.entries(body as Record<string, unknown>).map(([k, v]) => [
      k,
      SECRET_KEYS.includes(k) ? '***' : sanitize(v),
    ]),
  );
}

/**
 * Audit (Harakatlar tarixi): har bir muvaffaqiyatli o'zgartiruvchi so'rovni
 * (POST/PUT/PATCH/DELETE) kim, qachon, qaysi obyektga qilganini yozib boradi.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private readonly prisma: PrismaService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest();
    const action = ACTIONS[req.method as string];
    const user: AuthUser | undefined = req.user;
    if (!action || !user) return next.handle();

    return next.handle().pipe(
      tap((result: any) => {
        const path: string = req.originalUrl?.split('?')[0] ?? req.url;
        const entity = path.replace(/^\/api\//, '').split('/')[0] ?? 'unknown';
        const entityId: string | undefined =
          req.params?.id ?? (typeof result?.id === 'string' ? result.id : undefined);
        const companyId =
          user.companyId ??
          (typeof req.headers['x-company-id'] === 'string'
            ? req.headers['x-company-id']
            : null);

        this.prisma.auditLog
          .create({
            data: {
              companyId: companyId ?? result?.companyId ?? null,
              userId: user.id,
              action,
              entity,
              entityId,
              method: req.method,
              path,
              payload: sanitize(req.body) as any,
              ip: req.ip,
            },
          })
          .catch((e: Error) => this.logger.warn(`Audit yozilmadi: ${e.message}`));
      }),
    );
  }
}
