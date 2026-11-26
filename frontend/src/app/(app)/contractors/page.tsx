"use client";

import { FileText, Plus, Scale } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, TableCard } from "@/components/common";
import { Field, clean } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useApi, useApiMutation, useRole } from "@/lib/hooks";
import { canAccess } from "@/lib/nav";
import type { Contractor, Currency, Paged } from "@/lib/types";

const INV = ["/construction", "/finance", "/dashboard"];

export default function ContractorsPage() {
  const role = useRole();
  const isDirector = canAccess(role, ["DIRECTOR"]);
  const contractors = useApi<Paged<Contractor>>("/construction/contractors", { limit: 200 });
  const [ctrOpen, setCtrOpen] = useState(false);
  const [balanceOf, setBalanceOf] = useState<Contractor | null>(null);
  const balance = useApi<{ balances: { currency: Currency; accrued: string; paid: string; debt: string }[] }>(
    balanceOf ? `/construction/contractors/${balanceOf.id}/balance` : null,
  );
  const createCtr = useApiMutation((b: object) => api.post("/construction/contractors", b), { invalidate: INV, success: "Pudratchi qo‘shildi" });

  return (
    <>
      <PageHeader
        title="Pudratchilar"
        description="Pudratchi tashkilotlar, brigadalar va ular bilan hisob-kitob"
        actions={
          isDirector && (
            <Button onClick={() => setCtrOpen(true)}>
              <Plus /> Pudratchi
            </Button>
          )
        }
      />

      {contractors.error ? (
        <ErrorBlock error={contractors.error} onRetry={contractors.refetch} />
      ) : contractors.isLoading ? (
        <LoadingBlock />
      ) : !contractors.data?.items.length ? (
        <EmptyState title="Pudratchilar yo‘q" description="Pudratchi yoki brigada qo‘shing." />
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nomi</TableHead>
                <TableHead>Turi</TableHead>
                <TableHead className="hidden sm:table-cell">Telefon</TableHead>
                <TableHead className="hidden md:table-cell">STIR</TableHead>
                <TableHead className="w-56" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {contractors.data.items.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell className="text-muted-foreground">{c.isBrigade ? "Brigada" : "Pudratchi"}</TableCell>
                  <TableCell className="tabular hidden sm:table-cell">{c.phone ?? "—"}</TableCell>
                  <TableCell className="tabular hidden md:table-cell">{c.inn ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setBalanceOf(c)}>
                        <Scale /> Balans
                      </Button>
                      <Button size="sm" variant="ghost" nativeButton={false} render={<Link href={`/construction?contractorId=${c.id}`} />}>
                        <FileText /> Aktlar
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}

      <FormDialog
        open={ctrOpen}
        onOpenChange={setCtrOpen}
        title="Yangi pudratchi / brigada"
        onSubmit={(d) => createCtr.mutateAsync({ ...clean({ name: d.name, phone: d.phone, inn: d.inn }), isBrigade: d.isBrigade === "on" })}
      >
        <Field label="Nomi">
          <Input name="name" required minLength={2} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Telefon">
            <Input name="phone" />
          </Field>
          <Field label="STIR">
            <Input name="inn" />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isBrigade" className="size-4 accent-primary" /> Brigada (jismoniy shaxslar guruhi)
        </label>
      </FormDialog>

      <Dialog open={!!balanceOf} onOpenChange={(o) => !o && setBalanceOf(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Balans · {balanceOf?.name}</DialogTitle>
          </DialogHeader>
          {balance.isLoading || !balance.data ? (
            <LoadingBlock rows={2} />
          ) : balance.data.balances.length === 0 ? (
            <p className="text-sm text-muted-foreground">Hisob-kitoblar yo‘q</p>
          ) : (
            balance.data.balances.map((b) => (
              <div key={b.currency} className="grid grid-cols-3 gap-2 rounded-lg border p-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Hisoblangan</p>
                  <p className="tabular font-medium">{formatMoney(b.accrued, b.currency)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">To‘langan</p>
                  <p className="tabular font-medium">{formatMoney(b.paid, b.currency)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Qarz</p>
                  <p className={`tabular font-semibold ${Number(b.debt) > 0 ? "text-destructive" : ""}`}>{formatMoney(b.debt, b.currency)}</p>
                </div>
              </div>
            ))
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
