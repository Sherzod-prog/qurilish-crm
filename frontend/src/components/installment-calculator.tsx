"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Field } from "@/components/form";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, ApiError } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";
import type { Calculation } from "@/lib/types";
import { Spinner } from "./common";

export interface CalcParams {
  pricePerM2?: number;
  discountPercent?: number;
  downPaymentPercent?: number;
  months: number;
}

/**
 * Rassrochka kalkulyatori: maydonlar o'zgarganda backend (/contracts/calculate) orqali
 * aniq grafikni hisoblaydi — frontend va shartnoma summalari doim bir xil bo'ladi.
 */
export function InstallmentCalculator({
  apartmentId,
  defaultPrice,
  onChange,
}: {
  apartmentId: string;
  defaultPrice: string;
  onChange?: (params: CalcParams, calc: Calculation | null) => void;
}) {
  const [price, setPrice] = useState(defaultPrice);
  const [discount, setDiscount] = useState("0");
  const [down, setDown] = useState("30");
  const [months, setMonths] = useState("12");
  const params = useDebounced(
    {
      pricePerM2: Number(price) || undefined,
      discountPercent: Number(discount) || 0,
      downPaymentPercent: Number(down) || 0,
      months: Math.max(0, Math.floor(Number(months) || 0)),
    },
    300,
  );

  const query = useQuery({
    queryKey: ["calculate", apartmentId, params],
    queryFn: () => api.post<Calculation>("/contracts/calculate", { apartmentId, ...params }),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const calc = query.isError ? null : (query.data ?? null);
  const error = query.error ? (query.error instanceof ApiError ? query.error.message : "Hisoblashda xato") : null;
  const loading = query.isFetching;

  // Ota komponentga joriy parametrlar va natijani yetkazish
  useEffect(() => {
    onChange?.(params, query.isError ? null : (query.data ?? null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data, query.isError]);

  const cur = calc?.currency;

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="1 m² narxi">
          <Input type="number" min={1} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        <Field label="Chegirma, %">
          <Input type="number" min={0} max={100} step="0.1" value={discount} onChange={(e) => setDiscount(e.target.value)} />
        </Field>
        <Field label="Boshlang‘ich, %">
          <Input type="number" min={0} max={100} step="1" value={down} onChange={(e) => setDown(e.target.value)} />
        </Field>
        <Field label="Muddat, oy">
          <Input type="number" min={0} max={240} value={months} onChange={(e) => setMonths(e.target.value)} />
        </Field>
      </div>

      {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

      {calc && (
        <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
            {[
              ["Narx", formatMoney(calc.basePrice, cur)],
              ["Chegirma", formatMoney(calc.discount, cur)],
              ["Jami", formatMoney(calc.totalAmount, cur)],
              [calc.months ? "Oylik to‘lov" : "To‘liq to‘lov", formatMoney(calc.months ? calc.monthlyPayment : calc.totalAmount, cur)],
            ].map(([l, v], i) => (
              <div key={l} className="bg-card px-3 py-2.5">
                <p className="text-xs text-muted-foreground">{l}</p>
                <p className={`tabular text-sm font-semibold ${i === 2 ? "text-primary" : ""}`}>{v}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 max-h-64 overflow-y-auto rounded-lg border">
            <Table>
              <TableHeader className="sticky top-0 bg-card">
                <TableRow>
                  <TableHead className="w-24">№</TableHead>
                  <TableHead>Sana</TableHead>
                  <TableHead className="text-right">Summa</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {calc.schedule.map((r) => (
                  <TableRow key={r.index}>
                    <TableCell className="text-muted-foreground">{r.index === 0 ? "Boshlang‘ich" : r.index}</TableCell>
                    <TableCell className="tabular">{formatDate(r.dueDate)}</TableCell>
                    <TableCell className="tabular text-right font-medium">{formatMoney(r.amount, cur)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
      {!calc && loading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner /> Hisoblanmoqda…
        </div>
      )}
    </div>
  );
}
