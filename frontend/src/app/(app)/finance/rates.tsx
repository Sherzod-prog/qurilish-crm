"use client";

import { AlertTriangle, DollarSign, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { EmptyState, LoadingBlock } from "@/components/common";
import { Field } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { formatNumber, toInputDate } from "@/lib/format";
import { useApi, useApiMutation } from "@/lib/hooks";
import type { ExchangeRate, Paged, RateOn } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Kurs sanasi (@db.Date, UTC yarim tun) -> 22.11.2026 */
export const rateDay = (iso: string) => iso.slice(0, 10).split("-").reverse().join(".");

/** Berilgan sanada amal qiluvchi dollar kursi (YYYY-MM-DD) */
export function useRateOn(date: string | null) {
  return useApi<RateOn>(date ? "/finance/rates/on" : null, { date: date ?? undefined });
}

/** Dollar operatsiyasi formasida: qaysi kurs yoziladi */
export function UsdRateNote({ date, amount }: { date: string; amount?: number }) {
  const { data, isLoading } = useRateOn(date || toInputDate());
  if (isLoading) return <p className="text-xs text-muted-foreground">Kurs yuklanmoqda…</p>;
  const r = data?.rate;
  if (!r) {
    return (
      <p className="flex items-start gap-1.5 rounded-md bg-destructive/10 px-2.5 py-2 text-xs text-destructive">
        <AlertTriangle className="mt-px size-3.5 shrink-0" />
        Bu sana uchun dollar kursi belgilanmagan. Avval “Dollar kursi” bo‘limida kursni kiriting.
      </p>
    );
  }
  return (
    <p className="rounded-md bg-muted px-2.5 py-2 text-xs text-muted-foreground">
      Kurs ({rateDay(r.date)} dan): <span className="tabular font-medium text-foreground">1 USD = {formatNumber(r.rate)} so‘m</span>
      {!!amount && (
        <>
          {" "}· ≈ <span className="tabular font-medium text-foreground">{formatNumber(amount * Number(r.rate))} so‘m</span>
        </>
      )}
    </p>
  );
}

/** Sarlavhadagi tugma: bugungi kurs */
export function TodayRateButton({ onClick }: { onClick: () => void }) {
  const { data } = useRateOn(toInputDate());
  return (
    <Button variant="outline" onClick={onClick}>
      <DollarSign />
      {data?.rate ? <span className="tabular">{formatNumber(data.rate.rate)} so‘m</span> : "Dollar kursi"}
    </Button>
  );
}

export function RatesDialog({ open, onOpenChange, canDelete }: { open: boolean; onOpenChange: (o: boolean) => void; canDelete: boolean }) {
  const [date, setDate] = useState(toInputDate());
  const [rate, setRate] = useState("");
  const list = useApi<Paged<ExchangeRate>>(open ? "/finance/rates" : null, { limit: 60 });
  const inv = ["/finance/rates"];
  const save = useApiMutation((b: object) => api.post("/finance/rates", b), { invalidate: inv, success: "Kurs saqlandi" });
  const remove = useApiMutation((id: string) => api.delete(`/finance/rates/${id}`), { invalidate: inv, success: "Kurs o‘chirildi" });
  const items = list.data?.items ?? [];
  const existing = items.find((r) => r.date.slice(0, 10) === date);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Dollar kursi</DialogTitle>
          <DialogDescription>
            Kurs sana bo‘yicha belgilanadi. Dollar kirim/chiqimiga shu sanadagi (yoki undan oldingi eng so‘nggi) kurs yoziladi.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid grid-cols-[1fr_1fr_auto] items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate({ date, rate: Number(rate) }, { onSuccess: () => setRate("") });
          }}
        >
          <Field label="Sana">
            <Input type="date" value={date} max={toInputDate()} required onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="1 USD = ? so‘m">
            <Input
              type="number"
              step="0.01"
              min={1}
              required
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              placeholder={existing ? String(Number(existing.rate)) : "12750"}
            />
          </Field>
          <Button type="submit" disabled={save.isPending}>
            <Plus /> {existing ? "Yangilash" : "Saqlash"}
          </Button>
        </form>
        <div className="max-h-72 overflow-y-auto rounded-lg border text-sm">
          {list.isLoading ? (
            <div className="p-2">
              <LoadingBlock rows={3} />
            </div>
          ) : !items.length ? (
            <EmptyState title="Kurs hali kiritilmagan" />
          ) : (
            items.map((r, i) => (
              <div key={r.id} className={cn("flex items-center justify-between gap-2 px-3 py-1.5", i > 0 && "border-t")}>
                <span className="tabular">{rateDay(r.date)}</span>
                <span className="flex items-center gap-2">
                  <span className="tabular font-medium">{formatNumber(r.rate)} so‘m</span>
                  {canDelete && (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`${rateDay(r.date)} kursini o‘chirish`}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(r.id)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </span>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
