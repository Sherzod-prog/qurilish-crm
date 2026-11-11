import type { Currency } from "./types";

const num = (v: string | number | null | undefined) => {
  const n = typeof v === "number" ? v : Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

/** 1 234 567.89 — mahalliy uslubda, bo'shliq bilan */
export function formatNumber(v: string | number | null | undefined, digits = 2) {
  const n = num(v);
  const fixed = Number.isInteger(n) && digits === 2 ? 0 : digits;
  return n
    .toFixed(fixed)
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function formatMoney(v: string | number | null | undefined, currency?: Currency | string | null) {
  const s = formatNumber(v);
  if (!currency) return s;
  return currency === "USD" ? `$${s}` : `${s} so‘m`;
}

/** Katta summalarni qisqa ko'rinishda: 1.2 mln */
export function formatCompact(v: string | number | null | undefined) {
  const n = num(v);
  const short = (x: number) => String(+x.toFixed(1));
  if (Math.abs(n) >= 1e9) return `${short(n / 1e9)} mlrd`;
  if (Math.abs(n) >= 1e6) return `${short(n / 1e6)} mln`;
  if (Math.abs(n) >= 1e3) return `${short(n / 1e3)} ming`;
  return n.toFixed(0);
}

export function formatDate(v: string | Date | null | undefined) {
  if (!v) return "—";
  const d = new Date(v);
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
}

export function formatDateTime(v: string | Date | null | undefined) {
  if (!v) return "—";
  const d = new Date(v);
  return `${formatDate(d)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** <input type="date"> uchun YYYY-MM-DD */
export function toInputDate(d: Date = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function relativeDays(v: string | Date) {
  const diff = Math.round((new Date(v).getTime() - Date.now()) / 86_400_000);
  if (diff === 0) return "bugun";
  if (diff === 1) return "ertaga";
  if (diff === -1) return "kecha";
  return diff > 0 ? `${diff} kundan keyin` : `${-diff} kun oldin`;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
