import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { CompanyStatus } from '../../generated/prisma/enums.js';
import { JwtPayload } from '../../common/types.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(login: string, password: string, ip?: string) {
    const user = await this.prisma.user.findUnique({
      where: { login: login.trim().toLowerCase() },
      include: { company: { select: { status: true } } },
    });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException("Login yoki parol noto'g'ri");
    }
    if (!user.isActive) {
      throw new UnauthorizedException('Foydalanuvchi bloklangan');
    }
    if (user.company && user.company.status !== CompanyStatus.ACTIVE) {
      throw new UnauthorizedException('Kompaniya faol emas');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    await this.prisma.auditLog.create({
      data: {
        companyId: user.companyId,
        userId: user.id,
        action: 'LOGIN',
        entity: 'auth',
        entityId: user.id,
        ip,
      },
    });

    return this.issueTokens(user);
  }

  async refresh(refreshToken: string) {
    const [id, secret] = refreshToken.split('.');
    if (!id || !secret) throw new UnauthorizedException('Refresh token yaroqsiz');

    const stored = await this.prisma.refreshToken
      .findUnique({ where: { id }, include: { user: true } })
      .catch(() => null);
    if (
      !stored ||
      stored.revokedAt ||
      stored.expiresAt < new Date() ||
      stored.tokenHash !== sha256(secret) ||
      !stored.user.isActive
    ) {
      throw new UnauthorizedException('Refresh token yaroqsiz');
    }
    // Rotatsiya: eski token bekor qilinadi
    await this.prisma.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
    return this.issueTokens(stored.user);
  }

  async logout(refreshToken: string) {
    const [id] = refreshToken.split('.');
    await this.prisma.refreshToken
      .updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } })
      .catch(() => undefined);
    return { success: true };
  }

  async me(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        login: true,
        phone: true,
        role: true,
        companyId: true,
        company: { select: { id: true, name: true, currency: true } },
        lastLoginAt: true,
      },
    });
  }

  async changePassword(userId: string, oldPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcrypt.compare(oldPassword, user.passwordHash))) {
      throw new BadRequestException("Eski parol noto'g'ri");
    }
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash: await bcrypt.hash(newPassword, 10) },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    return { success: true };
  }

  private async issueTokens(user: {
    id: string;
    companyId: string | null;
    role: JwtPayload['role'];
    fullName: string;
  }) {
    const payload: JwtPayload = {
      sub: user.id,
      companyId: user.companyId,
      role: user.role,
      name: user.fullName,
    };
    const accessToken = await this.jwt.signAsync(payload);

    const days = Number(this.config.get('JWT_REFRESH_DAYS') ?? 30);
    const secret = randomBytes(48).toString('base64url');
    const record = await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(secret),
        expiresAt: new Date(Date.now() + days * 86_400_000),
      },
    });

    return {
      accessToken,
      refreshToken: `${record.id}.${secret}`,
      user: {
        id: user.id,
        fullName: user.fullName,
        role: user.role,
        companyId: user.companyId,
      },
    };
  }
}
