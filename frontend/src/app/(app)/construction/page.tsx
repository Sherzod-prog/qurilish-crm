"use client";

import { Check, Plus, Scale, Wallet } from "lucide-react";
import { useState } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pagination, StatusBadge, TableCard } from "@/components/common";
import { Field, NativeSelect, clean } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { WORK_ACT_STATUS } from "@/lib/constants";
import { formatDate, formatMoney, formatNumber, toInputDate } from "@/lib/format";
import { useApi, useApiMutation, useRole } from "@/lib/hooks";
import { canAccess } from "@/lib/nav";
import type { CashAccount, Contractor, Currency, Paged, Project, WorkAct, WorkActStatus } from "@/lib/types";

const INV = ["/construction", "/finance", "/dashboard"];

export default function ConstructionPage() {
  const role = useRole();
  const isDirector = canAccess(role, ["DIRECTOR"]);
  const canAct = canAccess(role, ["DIRECTOR", "FOREMAN"]);
  const canPay = canAccess(role, ["DIRECTOR", "CASHIER"]);
  const [contractorId, setContractorId] = useState("");
  const [status, setStatus] = useState<WorkActStatus | "">("");
  const [page, setPage] = useState(1);

  const contractors = useApi<Paged<Contractor>>("/construction/contractors", { limit: 200 });
  const projects = useApi<Paged<Project>>("/projects", { limit: 100 });
  const accounts = useApi<CashAccount[]>(canPay ? "/finance/accounts" : null);
  const acts = useApi<Paged<WorkAct>>("/construction/work-acts", { contractorId, status, page, limit: 25 });

  const [ctrOpen, setCtrOpen] = useState(false);
  const [actOpen, setActOpen] = useState(false);
  const [payAct, setPayAct] = useState<WorkAct | null>(null);
  const [balanceOf, setBalanceOf] = useState<Contractor | null>(null);
  const balance = useApi<{ balances: { currency: Currency; accrued: string; paid: string; debt: string }[] }>(
    balanceOf ? `/construction/contractors/${balanceOf.id}/balance` : null,
  );

  const createCtr = useApiMutation((b: object) => api.post("/construction/contractors", b), { invalidate: INV, success: "Pudratchi qo‘shildi" });
  const createAct = useApiMutation((b: object) => api.post("/construction/work-acts", b), { invalidate: INV, success: "Akt kiritildi" });
  const approve = useApiMutation((id: string) => api.patch(`/construction/work-acts/${id}/approve`), { invalidate: INV, success: "Akt tasdiqlandi" });
  const pay = useApiMutation((b: object) => api.post("/finance/transactions", b), { invalidate: INV, success: "To‘lov amalga oshirildi" });

  return (
    <>
      <PageHeader
        title="Pudratchilar · Forma-2"
        description="Bajarilgan ishlar aktlari va pudratchilarga ish haqi"
        actions={
          <>
            {isDirector && (
              <Button variant="outline" onClick={() => setCtrOpen(true)}>
                <Plus /> Pudratchi
              </Button>
            )}
            {canAct && (
              <Button onClick={() => setActOpen(true)}>
                <Plus /> Ish akti
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[300px_1fr]">
        <div>
          <h2 className="mb-2 text-sm font-semibold">Pudratchilar va brigadalar</h2>
          <div className="grid gap-1.5">
            <button
              type="button"
              onClick={() => { setContractorId(""); setPage(1); }}
              className={`rounded-lg border px-3 py-2 text-left text-sm ${!contractorId ? "border-primary bg-primary/5" : "bg-card hover:bg-muted"}`}
            >
              Barchasi
            </button>
            {contractors.data?.items.map((c) => (
              <div
                key={c.id}
                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${contractorId === c.id ? "border-primary bg-primary/5" : "bg-card"}`}
              >
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => { setContractorId(c.id); setPage(1); }}>
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="text-xs text-muted-foreground">{c.isBrigade ? "Brigada" : "Pudratchi"}{c.phone && ` · ${c.phone}`}</span>
                </button>
                <Button size="icon-sm" variant="ghost" onClick={() => setBalanceOf(c)} aria-label="Balans">
                  <Scale />
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <NativeSelect value={status} onChange={(e) => { setStatus(e.target.value as WorkActStatus); setPage(1); }} className="mb-3 w-44" aria-label="Holat">
            <option value="">Barcha aktlar</option>
            {Object.entries(WORK_ACT_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </NativeSelect>
          {acts.error ? (
            <ErrorBlock error={acts.error} onRetry={acts.refetch} />
          ) : acts.isLoading ? (
            <LoadingBlock />
          ) : !acts.data?.items.length ? (
            <EmptyState title="Ish aktlari yo‘q" />
          ) : (
            <>
              <TableCard>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Sana</TableHead>
                      <TableHead>Ish</TableHead>
                      <TableHead className="hidden md:table-cell">Pudratchi</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Hajm</TableHead>
                      <TableHead className="text-right">Summa</TableHead>
                      <TableHead>Holat</TableHead>
                      <TableHead className="w-28" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {acts.data.items.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="tabular">{formatDate(a.date)}</TableCell>
                        <TableCell>
                          <span className="font-medium">{a.title}</span>
                          <span className="block text-xs text-muted-foreground">{a.project.name}</span>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{a.contractor.name}</TableCell>
                        <TableCell className="tabular hidden text-right sm:table-cell">
                          {formatNumber(a.volume, 3)} {a.unit} × {formatNumber(a.unitPrice)}
                        </TableCell>
                        <TableCell className="tabular text-right font-semibold">{formatMoney(a.amount, a.currency)}</TableCell>
                        <TableCell>
                          <StatusBadge tone={WORK_ACT_STATUS[a.status].tone}>{WORK_ACT_STATUS[a.status].label}</StatusBadge>
                        </TableCell>
                        <TableCell className="text-right">
                          {a.status === "DRAFT" && isDirector && (
                            <Button size="sm" variant="outline" onClick={() => approve.mutate(a.id)}>
                              <Check /> Tasdiqlash
                            </Button>
                          )}
                          {a.status === "APPROVED" && canPay && (
                            <Button size="sm" onClick={() => setPayAct(a)}>
                              <Wallet /> To‘lash
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableCard>
              <Pagination page={page} limit={25} total={acts.data.total} onPage={setPage} />
            </>
          )}
        </div>
      </div>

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

      <FormDialog
        open={actOpen}
        onOpenChange={setActOpen}
        title="Bajarilgan ish akti (Forma-2)"
        wide
        onSubmit={(d) =>
          createAct.mutateAsync({
            contractorId: d.contractorId,
            projectId: d.projectId,
            title: d.title,
            unit: d.unit,
            volume: Number(d.volume),
            unitPrice: Number(d.unitPrice),
            ...(d.currency && { currency: d.currency }),
            ...(d.date && { date: new Date(d.date).toISOString() }),
          })
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Pudratchi">
            <NativeSelect name="contractorId" required defaultValue={contractorId}>
              <option value="">— Tanlang —</option>
              {contractors.data?.items.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Obyekt">
            <NativeSelect name="projectId" required defaultValue="">
              <option value="">— Tanlang —</option>
              {projects.data?.items.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        <Field label="Ish nomi">
          <Input name="title" required minLength={2} placeholder="3-qavat g‘isht terish" />
        </Field>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Field label="Birlik">
            <Input name="unit" required placeholder="m³" />
          </Field>
          <Field label="Hajm">
            <Input name="volume" type="number" step="0.001" min={0.001} required />
          </Field>
          <Field label="Narx (birlik)">
            <Input name="unitPrice" type="number" step="0.01" min={0.01} required />
          </Field>
          <Field label="Valyuta">
            <NativeSelect name="currency" defaultValue="">
              <option value="">Kompaniya</option>
              <option value="USD">USD</option>
              <option value="UZS">UZS</option>
            </NativeSelect>
          </Field>
          <Field label="Sana">
            <Input name="date" type="date" defaultValue={toInputDate()} />
          </Field>
        </div>
      </FormDialog>

      <FormDialog
        open={!!payAct}
        onOpenChange={(o) => !o && setPayAct(null)}
        title="Akt bo‘yicha to‘lov"
        description={payAct ? `${payAct.contractor.name} · ${payAct.title} · ${formatMoney(payAct.amount, payAct.currency)}` : undefined}
        submitLabel="To‘lash"
        onSubmit={(d) =>
          pay.mutateAsync({ accountId: d.accountId, type: "EXPENSE", amount: Number(d.amount), workActId: payAct!.id, description: `Forma-2: ${payAct!.title}` })
        }
      >
        <Field label="Schet">
          <NativeSelect name="accountId" required defaultValue="">
            <option value="">— Tanlang —</option>
            {accounts.data
              ?.filter((a) => a.isActive && a.currency === payAct?.currency)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {formatMoney(a.balance, a.currency)}
                </option>
              ))}
          </NativeSelect>
        </Field>
        <Field label="Summa">
          <Input name="amount" type="number" step="0.01" min={0.01} required defaultValue={payAct ? Number(payAct.amount) : undefined} />
        </Field>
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
