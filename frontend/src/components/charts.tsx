"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCompact, formatMoney } from "@/lib/format";
import type { Currency } from "@/lib/types";

const MONTHS = ["Yan", "Fev", "Mar", "Apr", "May", "Iyn", "Iyl", "Avg", "Sen", "Okt", "Noy", "Dek"];

export interface MonthlyRow {
  month: string; // YYYY-MM
  type: "INCOME" | "EXPENSE";
  currency: Currency;
  amount: string;
}

const SERIES = [
  { key: "income", label: "Kirim", color: "var(--series-1)" },
  { key: "expense", label: "Chiqim", color: "var(--series-2)" },
] as const;

/** Oxirgi 12 oy: kirim va chiqim (bitta o'q, guruhlangan ustunlar) */
export function MonthlyCashChart({ rows, currency }: { rows: MonthlyRow[]; currency: Currency }) {
  const now = new Date();
  const data = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const pick = (t: string) =>
      Number(rows.find((r) => r.month === key && r.type === t && r.currency === currency)?.amount ?? 0);
    return { label: `${MONTHS[d.getMonth()]}${d.getMonth() === 0 ? ` ’${String(d.getFullYear()).slice(2)}` : ""}`, income: pick("INCOME"), expense: pick("EXPENSE") };
  });
  const empty = data.every((d) => !d.income && !d.expense);

  return (
    <div>
      <div className="mb-3 flex items-center gap-4 text-xs text-muted-foreground" aria-hidden>
        {SERIES.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <div className="relative h-64">
        {empty && (
          <p className="absolute inset-0 z-10 flex items-center justify-center text-sm text-muted-foreground">
            Bu valyutada hali tranzaksiyalar yo‘q
          </p>
        )}
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} barCategoryGap="28%" margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} interval={0} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={68}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickFormatter={(v) => formatCompact(v)}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
                    <p className="mb-1 font-medium">{label}</p>
                    {SERIES.map((s) => (
                      <p key={s.key} className="flex items-center gap-2">
                        <span className="size-2 rounded-sm" style={{ background: s.color }} />
                        <span className="text-muted-foreground">{s.label}</span>
                        <span className="tabular ml-auto pl-3 font-medium text-foreground">
                          {formatMoney(payload.find((p) => p.dataKey === s.key)?.value as number, currency)}
                        </span>
                      </p>
                    ))}
                  </div>
                ) : null
              }
            />
            {SERIES.map((s) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={22} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
