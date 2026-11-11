import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationChannel } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';

/**
 * SMS (Eskiz.uz) va Telegram bildirishnomalari.
 * Kalitlar .env da berilmagan bo'lsa — xabar faqat logga yoziladi (dev rejim).
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private eskizToken: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  // ------------------------- SMS (Eskiz.uz) -------------------------

  async sendSms(phone: string, message: string, companyId?: string | null) {
    const mobile = phone.replace(/\D/g, '');
    let success = false;
    let error: string | undefined;
    try {
      const email = this.config.get<string>('ESKIZ_EMAIL');
      if (!email) {
        this.logger.log(`[SMS dev] ${mobile}: ${message}`);
        success = true;
      } else {
        const token = await this.getEskizToken();
        const form = new FormData();
        form.set('mobile_phone', mobile);
        form.set('message', message);
        form.set('from', this.config.get<string>('ESKIZ_FROM') ?? '4546');
        const res = await fetch('https://notify.eskiz.uz/api/message/sms/send', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
        if (res.status === 401) this.eskizToken = null;
        success = res.ok;
        if (!res.ok) error = `${res.status} ${await res.text()}`;
      }
    } catch (e) {
      error = (e as Error).message;
    }
    await this.log(NotificationChannel.SMS, mobile, message, success, error, companyId);
    return success;
  }

  private async getEskizToken(): Promise<string> {
    if (this.eskizToken && this.eskizToken.expiresAt > Date.now()) {
      return this.eskizToken.value;
    }
    const form = new FormData();
    form.set('email', this.config.getOrThrow('ESKIZ_EMAIL'));
    form.set('password', this.config.getOrThrow('ESKIZ_PASSWORD'));
    const res = await fetch('https://notify.eskiz.uz/api/auth/login', {
      method: 'POST',
      body: form,
    });
    if (!res.ok) throw new Error(`Eskiz auth xatosi: ${res.status}`);
    const json = (await res.json()) as { data?: { token?: string } };
    const value = json.data?.token;
    if (!value) throw new Error('Eskiz token olinmadi');
    // Token 30 kun amal qiladi — 25 kunda yangilaymiz
    this.eskizToken = { value, expiresAt: Date.now() + 25 * 86_400_000 };
    return value;
  }

  // ------------------------- Telegram -------------------------

  async sendTelegram(chatId: string, text: string, companyId?: string | null) {
    let success = false;
    let error: string | undefined;
    try {
      const token = this.config.get<string>('TELEGRAM_BOT_TOKEN');
      if (!token) {
        this.logger.log(`[Telegram dev] ${chatId}:\n${text}`);
        success = true;
      } else {
        const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
        });
        success = res.ok;
        if (!res.ok) error = `${res.status} ${await res.text()}`;
      }
    } catch (e) {
      error = (e as Error).message;
    }
    await this.log(NotificationChannel.TELEGRAM, chatId, text, success, error, companyId);
    return success;
  }

  private async log(
    channel: NotificationChannel,
    recipient: string,
    message: string,
    success: boolean,
    error?: string,
    companyId?: string | null,
  ) {
    if (!success) this.logger.warn(`${channel} yuborilmadi (${recipient}): ${error}`);
    await this.prisma.notificationLog
      .create({ data: { channel, recipient, message, success, error, companyId } })
      .catch(() => undefined);
  }
}
