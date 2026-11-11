import type { Prisma } from '../generated/prisma/client.js';
import { Role } from '../generated/prisma/enums.js';

export interface AuthUser {
  id: string;
  companyId: string | null;
  role: Role;
  fullName: string;
}

export interface JwtPayload {
  sub: string;
  companyId: string | null;
  role: Role;
  name: string;
}

/** Interaktiv tranzaksiya ichidagi Prisma klienti */
export type PrismaTx = Prisma.TransactionClient;
