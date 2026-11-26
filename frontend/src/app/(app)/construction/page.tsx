"use client";

import { Check, Plus, Wallet } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pagination, StatusBadge, TableCard } from "@/components/common";
import { Field, NativeSelect } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { WORK_ACT_STATUS } from "@/lib/constants";
import { formatDate, formatMoney, formatNumber, toInputDate } from "@/lib/format";
import { useApi, useApiMutation, useRole } from "@/lib/hooks";
import { canAccess } from "@/lib/nav";
import type { CashAccount, Contractor, Paged, Project, WorkAct, WorkActStatus } from "@/lib/types";

const INV = ["/construction", "/finance", "/dashboard"];

export default function ConstructionPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <WorkActs />
    </Suspense>
  );
}

function WorkActs() {
  const role = useRole();
  const isDirector = canAccess(role, ["DIRECTOR"]);
  const canAct = canAccess(role, ["DIRECTOR", "FOREMAN"]);
  const canPay = canAccess(role, ["DIRECTOR", "CASHIER"]);
  // Pudratchilar sahifasidagi "Aktlar" tugmasi ?contractorId= bilan ochadi
  const [contractorId, setContractorId] = useState(useSearchParams().get("contractorId") ?? "");
  const [status, setStatus] = useState<WorkActStatus | "">("");
  const [page, setPage] = useState(1);

  const contractors = useApi<Paged<Contractor>>("/construction/contractors", { limit: 200 });
  const projects = useApi<Paged<Project>>("/projects", { limit: 100 });
  const accounts = useApi<CashAccount[]>(canPay ? "/finance/accounts" : null);
  const acts = useApi<Paged<WorkAct>>("/construction/work-acts", { contractorId, status, page, limit: 25 });

  const [actOpen, setActOpen] = useState(false);
  const [payAct, setPayAct] = useState<WorkAct | null>(null);

  const createAct = useApiMutation((b: object) => api.post("/construction/work-acts", b), { invalidate: INV, success: "Akt kiritildi" });
  const approve = useApiMutation((id: string) => api.patch(`/construction/work-acts/${id}/approve`), { invalidate: INV, success: "Akt tasdiqlandi" });
  const pay = useApiMutation((b: object) => api.post("/finance/transactions", b), { invalidate: INV, success: "To‘lov amalga oshirildi" });

  return (
    <>
      <PageHeader
        title="Forma-2 · Ish aktlari"
        description="Bajarilgan ishlar aktlari, tasdiqlash va pudratchilarga to‘lov"
        actions={
          canAct && (
            <Button onClick={() => setActOpen(true)}>
              <Plus /> Ish akti
            </Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <NativeSelect value={contractorId} onChange={(e) => { setContractorId(e.target.value); setPage(1); }} className="w-64" aria-label="Pudratchi">
          <option value="">Barcha pudratchilar</option>
          {contractors.data?.items.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect value={status} onChange={(e) => { setStatus(e.target.value as WorkActStatus); setPage(1); }} className="w-44" aria-label="Holat">
          <option value="">Barcha aktlar</option>
          {Object.entries(WORK_ACT_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </NativeSelect>
      </div>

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
    </>
  );
}
