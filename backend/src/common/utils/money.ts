import { Prisma } from '../../generated/prisma/client.js';

export const Decimal = Prisma.Decimal;
export type Decimal = Prisma.Decimal;

export type Num = Decimal | number | string;

export const D = (v: Num | null | undefined) => new Decimal(v ?? 0);

/** 2 xonagacha yaxlitlash (pul summalari) */
export const round2 = (v: Num) =>
  D(v).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return d;
}

export function startOfDay(date = new Date()): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function formatMoney(v: Num, currency?: string) {
  const s = D(v)
    .toFixed(2)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return currency ? `${s} ${currency}` : s;
}

export function formatDate(d: Date) {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}.${d.getFullYear()}`;
}
