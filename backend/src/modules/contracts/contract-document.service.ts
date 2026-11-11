import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Docxtemplater from 'docxtemplater';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import PizZip from 'pizzip';
import { Tenant } from '../../common/tenant.js';
import { formatDate, formatMoney } from '../../common/utils/money.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { buildDefaultTemplate } from './default-template.js';

/** Shartnoma .docx hujjatini shablon asosida generatsiya qiladi (docxtemplater) */
@Injectable()
export class ContractDocumentService {
  private readonly storageDir: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.storageDir = resolve(config.get<string>('STORAGE_DIR') ?? './storage');
  }

  async generate(contractId: string, t: Tenant) {
    const c = await this.prisma.contract.findFirstOrThrow({
      where: { id: contractId, ...t.scope },
      include: {
        company: true,
        client: true,
        apartment: { include: { block: true, floor: true, project: true } },
        schedule: { orderBy: { index: 'asc' } },
      },
    });

    const template = await this.loadTemplate(c.companyId);
    const doc = new Docxtemplater(new PizZip(template), {
      paragraphLoop: true,
      linebreaks: true,
      nullGetter: () => '',
    });

    doc.render({
      number: c.number,
      date: formatDate(c.signedAt),
      city: 'Toshkent sh.',
      companyName: c.company.name,
      companyInn: c.company.inn ?? '',
      directorName: c.company.directorName ?? '',
      clientName: c.client.fullName,
      clientPhone: c.client.phone,
      clientAddress: c.client.address ?? '',
      passport: [c.client.passportSeries, c.client.passportIssued].filter(Boolean).join(', '),
      pinfl: c.client.pinfl ?? '',
      projectName: c.apartment.project.name,
      blockName: c.apartment.block.name,
      entrance: c.apartment.entrance,
      floor: c.apartment.floor.number,
      apartmentNumber: c.apartment.number,
      rooms: c.apartment.rooms,
      area: c.area.toFixed(2),
      pricePerM2: formatMoney(c.pricePerM2),
      discount: formatMoney(c.discount),
      totalAmount: formatMoney(c.totalAmount),
      downPayment: formatMoney(c.downPayment),
      months: c.months,
      currency: c.currency,
      schedule: c.schedule.map((s) => ({
        no: s.index === 0 ? "Boshlang'ich" : String(s.index),
        dueDate: formatDate(s.dueDate),
        amount: `${formatMoney(s.amount)} ${c.currency}`,
      })),
    });

    const buffer = doc.toBuffer();
    const dir = join(this.storageDir, 'contracts', c.companyId);
    await mkdir(dir, { recursive: true });
    const filePath = join(dir, `${c.id}.docx`);
    await writeFile(filePath, buffer);
    await this.prisma.contract.update({ where: { id: c.id }, data: { filePath } });

    return {
      buffer,
      fileName: `Shartnoma_${c.number}.docx`,
      url: `/api/contracts/${c.id}/document`,
    };
  }

  private async loadTemplate(companyId: string): Promise<Buffer> {
    const custom = join(this.storageDir, 'templates', `${companyId}.docx`);
    if (existsSync(custom)) return readFile(custom);
    const fallback = join(this.storageDir, 'templates', 'default.docx');
    if (!existsSync(fallback)) {
      await mkdir(join(this.storageDir, 'templates'), { recursive: true });
      await writeFile(fallback, buildDefaultTemplate());
    }
    return readFile(fallback);
  }
}
