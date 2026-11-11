"use client";

import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Ban, Landmark, Plus, Tags, Wallet } from "lucide-react";
import { useState } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pagination, SearchInput, StatusBadge } from "@/components/common";
import { Field, NativeSelect } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { ACCOUNT_TYPE } from "@/lib/constants";
import { formatDate, formatMoney, toInputDate } from "@/lib/format";
import { useApi, useApiMutation, useDebounced, useRole } from "@/lib/hooks";
import { canAccess } from "@/lib/nav";
import type { CashAccount, Category, Contractor, Currency, Paged, Project, Supplier, Transaction, TransactionType } from "@/lib/types";
import { cn } from "@/lib/utils";

type TxPage = Paged<Transaction> & { totals: { type: TransactionType; currency: Currency; amount: string | null }[] };

function AccountCard({ a, active, onClick }: { a: CashAccount; active: boolean; onClick: () => void }) {
  const Icon = a.type === "BANK" ? Landmark : Wallet;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-xl border bg-card p-4 text-left transition-all hover:shadow-md",
        active && "border-primary ring-3 ring-primary/15",
        !a.isActive && "opacity-50",
      )}
    >
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Icon className="size-3.5" /> {ACCOUNT_TYPE[a.type]}
        </span>
        <span>{a.currency}</span>
      </div>
      <p className="mt-2 truncate text-sm font-medium">{a.name}</p>
      <p className="tabular mt-1 text-xl font-semibold tracking-tight">{formatMoney(a.balance, a.currency)}</p>
    </button>
  );
}

export default function FinancePage() {
  const role = useRole();
  const isDirector = canAccess(role, ["DIRECTOR"]);
  const [accountId, setAccountId] = useState("");
  const [type, setType] = useState<TransactionType | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);

  const accounts = useApi<CashAccount[]>("/finance/accounts");
  const categories = useApi<Category[]>("/finance/categories");
  const projects = useApi<Paged<Project>>("/projects", { limit: 100 });
  const suppliers = useApi<Paged<Supplier>>("/warehouse/suppliers", { limit: 200 });
  const contractors = useApi<Paged<Contractor>>("/construction/contractors", { limit: 200 });
  const tx = useApi<TxPage>("/finance/transactions", {
    accountId,
    type,
    search: q,
    page,
    limit: 25,
    from: from ? new Date(from).toISOString() : undefined,
    to: to ? new Date(to + "T23:59:59").toISOString() : undefined,
  });

  const [txType, setTxType] = useState<TransactionType | null>(null);
  const [txAccount, setTxAccount] = useState("");
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferFrom, setTransferFrom] = useState("");
  const [transferTo, setTransferTo] = useState("");
  const [accountOpen, setAccountOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [cancelTx, setCancelTx] = useState<Transaction | null>(null);

  const inv = ["/finance", "/dashboard", "/contracts", "/construction"];
  const createTx = useApiMutation((b: object) => api.post("/finance/transactions", b), { invalidate: inv, success: "Tranzaksiya saqlandi" });
  const transfer = useApiMutation((b: object) => api.post("/finance/transfer", b), { invalidate: inv, success: "O‘tkazma bajarildi" });
  const createAccount = useApiMutation((b: object) => api.post("/finance/accounts", b), { invalidate: inv, success: "Schet ochildi" });
  const createCategory = useApiMutation((b: object) => api.post("/finance/categories", b), { invalidate: ["/finance/categories"], success: "Modda qo‘shildi" });
  const cancel = useApiMutation((b: { id: string; reason: string }) => api.patch(`/finance/transactions/${b.id}/cancel`, { reason: b.reason }), {
    invalidate: inv,
    success: "Tranzaksiya bekor qilindi",
  });

  const acc = (id: string) => accounts.data?.find((a) => a.id === id);
  const txAcc = acc(txAccount);
  const tFrom = acc(transferFrom);
  const tTo = acc(transferTo);
  const totals = tx.data?.totals ?? [];
  const sum = (t: TransactionType) =>
    totals.filter((r) => r.type === t).map((r) => formatMoney(r.amount, r.currency)).join(" · ") || "0";

  return (
    <>
      <PageHeader
        title="Kassa va tranzaksiyalar"
        description="Har bir kirim/chiqim schet balansini bitta tranzaksiyada yangilaydi"
        actions={
          <>
            <Button variant="outline" onClick={() => setTransferOpen(true)}>
              <ArrowLeftRight /> O‘tkazma
            </Button>
            <Button variant="outline" onClick={() => setTxType("EXPENSE")}>
              <ArrowUpRight /> Chiqim
            </Button>
            <Button onClick={() => setTxType("INCOME")}>
              <ArrowDownLeft /> Kirim
            </Button>
          </>
        }
      />

      {accounts.error ? (
        <ErrorBlock error={accounts.error} onRetry={accounts.refetch} />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {accounts.data?.map((a) => (
            <AccountCard key={a.id} a={a} active={accountId === a.id} onClick={() => { setAccountId(accountId === a.id ? "" : a.id); setPage(1); }} />
          ))}
          {isDirector && (
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className="flex min-h-28 items-center justify-center gap-2 rounded-xl border border-dashed text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            >
              <Plus className="size-4" /> Yangi schet
            </button>
          )}
        </div>
      )}

      <Card className="mt-6 gap-0 py-0">
        <CardContent className="flex flex-wrap items-end gap-2 border-b p-4">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Izoh bo‘yicha" />
          <NativeSelect value={type} onChange={(e) => { setType(e.target.value as TransactionType); setPage(1); }} className="w-36" aria-label="Turi">
            <option value="">Barchasi</option>
            <option value="INCOME">Kirim</option>
            <option value="EXPENSE">Chiqim</option>
          </NativeSelect>
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="w-40" aria-label="Dan" />
          <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="w-40" aria-label="Gacha" />
          <Button variant="ghost" size="sm" onClick={() => setCatOpen(true)} className="ml-auto">
            <Tags /> Moddalar
          </Button>
        </CardContent>
        <div className="flex flex-wrap gap-x-6 gap-y-1 border-b px-4 py-2.5 text-sm">
          <span>
            <span className="text-muted-foreground">Kirim: </span>
            <span className="tabular font-semibold text-success">{sum("INCOME")}</span>
          </span>
          <span>
            <span className="text-muted-foreground">Chiqim: </span>
            <span className="tabular font-semibold text-destructive">{sum("EXPENSE")}</span>
          </span>
        </div>
        {tx.error ? (
          <div className="p-4">
            <ErrorBlock error={tx.error} onRetry={tx.refetch} />
          </div>
        ) : tx.isLoading ? (
          <div className="p-4">
            <LoadingBlock />
          </div>
        ) : !tx.data?.items.length ? (
          <div className="p-4">
            <EmptyState title="Tranzaksiyalar yo‘q" />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Sana</TableHead>
                <TableHead>Tavsif</TableHead>
                <TableHead className="hidden md:table-cell">Schet</TableHead>
                <TableHead className="hidden lg:table-cell">Modda / obyekt</TableHead>
                <TableHead className="text-right">Summa</TableHead>
                <TableHead className="hidden pr-4 sm:table-cell">Kassir</TableHead>
                {isDirector && <TableHead className="w-10" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {tx.data.items.map((t) => (
                <TableRow key={t.id} className={cn(t.isCancelled && "opacity-50")}>
                  <TableCell className="tabular pl-4">{formatDate(t.date)}</TableCell>
                  <TableCell className="max-w-72">
                    <span className="block truncate">
                      {t.contract
                        ? `№${t.contract.number} · ${t.contract.client.fullName}`
                        : t.supplier?.name ?? t.contractor?.name ?? t.description ?? "—"}
                    </span>
                    {(t.contract || t.supplier || t.contractor) && t.description && (
                      <span className="block truncate text-xs text-muted-foreground">{t.description}</span>
                    )}
                    {t.isCancelled && <StatusBadge tone="danger">Bekor qilingan</StatusBadge>}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{t.account.name}</TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">
                    {[t.category?.name, t.project?.name].filter(Boolean).join(" · ") || "—"}
                  </TableCell>
                  <TableCell className={cn("tabular text-right font-semibold", t.type === "INCOME" ? "text-success" : "text-destructive")}>
                    {t.type === "INCOME" ? "+" : "−"}
                    {formatMoney(t.amount, t.currency)}
                  </TableCell>
                  <TableCell className="hidden pr-4 text-muted-foreground sm:table-cell">{t.createdBy.fullName}</TableCell>
                  {isDirector && (
                    <TableCell>
                      {!t.isCancelled && (
                        <Button size="icon-sm" variant="ghost" onClick={() => setCancelTx(t)} aria-label="Bekor qilish">
                          <Ban />
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {tx.data && <Pagination page={page} limit={25} total={tx.data.total} onPage={setPage} />}

      {/* Kirim / Chiqim */}
      <FormDialog
        key={txType ?? "none"}
        open={!!txType}
        onOpenChange={(o) => !o && setTxType(null)}
        title={txType === "INCOME" ? "Kirim" : "Chiqim"}
        description={txType === "INCOME" ? "Mijoz to‘lovlarini shartnoma sahifasidan qabul qilish qulayroq." : undefined}
        onSubmit={(d) =>
          createTx.mutateAsync({
            accountId: d.accountId,
            type: txType,
            amount: Number(d.amount),
            ...(d.categoryId && { categoryId: d.categoryId }),
            ...(d.projectId && { projectId: d.projectId }),
            ...(d.supplierId && { supplierId: d.supplierId }),
            ...(d.contractorId && { contractorId: d.contractorId }),
            ...(d.description && { description: d.description }),
            ...(d.date && { date: new Date(d.date).toISOString() }),
          })
        }
      >
        <Field label="Schet">
          <NativeSelect name="accountId" required value={txAccount} onChange={(e) => setTxAccount(e.target.value)}>
            <option value="">— Tanlang —</option>
            {accounts.data?.filter((a) => a.isActive).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} — {formatMoney(a.balance, a.currency)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Summa${txAcc ? `, ${txAcc.currency}` : ""}`}>
            <Input name="amount" type="number" step="0.01" min={0.01} required />
          </Field>
          <Field label="Sana">
            <Input name="date" type="date" defaultValue={toInputDate()} />
          </Field>
          <Field label="Modda">
            <NativeSelect name="categoryId" defaultValue="">
              <option value="">—</option>
              {categories.data?.filter((c) => c.type === txType).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Obyekt">
            <NativeSelect name="projectId" defaultValue="">
              <option value="">—</option>
              {projects.data?.items.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {txType === "EXPENSE" && (
            <>
              <Field label="Postavshik">
                <NativeSelect name="supplierId" defaultValue="">
                  <option value="">—</option>
                  {suppliers.data?.items.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Pudratchi">
                <NativeSelect name="contractorId" defaultValue="">
                  <option value="">—</option>
                  {contractors.data?.items.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </>
          )}
        </div>
        <Field label="Izoh">
          <Textarea name="description" rows={2} />
        </Field>
      </FormDialog>

      {/* O'tkazma */}
      <FormDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        title="Schetlar arasi o‘tkazma"
        onSubmit={(d) =>
          transfer.mutateAsync({
            fromAccountId: d.fromAccountId,
            toAccountId: d.toAccountId,
            amount: Number(d.amount),
            ...(d.exchangeRate && { exchangeRate: Number(d.exchangeRate) }),
            ...(d.description && { description: d.description }),
          })
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Qayerdan">
            <NativeSelect name="fromAccountId" required value={transferFrom} onChange={(e) => setTransferFrom(e.target.value)}>
              <option value="">—</option>
              {accounts.data?.filter((a) => a.isActive).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Qayerga">
            <NativeSelect name="toAccountId" required value={transferTo} onChange={(e) => setTransferTo(e.target.value)}>
              <option value="">—</option>
              {accounts.data?.filter((a) => a.isActive && a.id !== transferFrom).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={`Summa${tFrom ? `, ${tFrom.currency}` : ""}`} hint={tFrom ? `Qoldiq: ${formatMoney(tFrom.balance, tFrom.currency)}` : undefined}>
            <Input name="amount" type="number" step="0.01" min={0.01} required />
          </Field>
          {tFrom && tTo && tFrom.currency !== tTo.currency && (
            <Field label="Kurs: 1 USD = ? so‘m">
              <Input name="exchangeRate" type="number" step="0.01" min={1} required />
            </Field>
          )}
        </div>
        <Field label="Izoh">
          <Input name="description" />
        </Field>
      </FormDialog>

      <FormDialog
        open={accountOpen}
        onOpenChange={setAccountOpen}
        title="Yangi schet"
        onSubmit={(d) => createAccount.mutateAsync(d)}
      >
        <Field label="Nomi">
          <Input name="name" required minLength={2} placeholder="Asosiy kassa (USD)" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Turi">
            <NativeSelect name="type" defaultValue="CASH">
              {Object.entries(ACCOUNT_TYPE).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Valyuta">
            <NativeSelect name="currency" defaultValue="USD">
              <option value="USD">USD</option>
              <option value="UZS">UZS</option>
            </NativeSelect>
          </Field>
        </div>
      </FormDialog>

      <Dialog open={catOpen} onOpenChange={setCatOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Kirim / xarajat moddalari</DialogTitle>
          </DialogHeader>
          <div className="grid max-h-60 gap-1 overflow-y-auto rounded-lg border p-2 text-sm">
            {categories.data?.length === 0 && <p className="p-2 text-muted-foreground">Moddalar yo‘q</p>}
            {categories.data?.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded px-2 py-1 hover:bg-muted">
                {c.name}
                <StatusBadge tone={c.type === "INCOME" ? "success" : "danger"}>{c.type === "INCOME" ? "Kirim" : "Chiqim"}</StatusBadge>
              </div>
            ))}
          </div>
          <form
            className="grid grid-cols-[1fr_120px_auto] items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const d = Object.fromEntries(new FormData(form));
              createCategory.mutate(d, { onSuccess: () => form.reset() });
            }}
          >
            <Field label="Yangi modda">
              <Input name="name" required minLength={2} />
            </Field>
            <Field label="Turi">
              <NativeSelect name="type" defaultValue="EXPENSE">
                <option value="EXPENSE">Chiqim</option>
                <option value="INCOME">Kirim</option>
              </NativeSelect>
            </Field>
            <Button type="submit" disabled={createCategory.isPending}>
              <Plus /> Qo‘shish
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <FormDialog
        open={!!cancelTx}
        onOpenChange={(o) => !o && setCancelTx(null)}
        title="Tranzaksiyani bekor qilish"
        description={
          cancelTx
            ? `${formatMoney(cancelTx.amount, cancelTx.currency)} · ${formatDate(cancelTx.date)}. Schet balansi va (bo‘lsa) to‘lov grafigi qayta hisoblanadi.`
            : undefined
        }
        submitLabel="Bekor qilish"
        onSubmit={(d) => cancel.mutateAsync({ id: cancelTx!.id, reason: d.reason })}
      >
        <Field label="Sabab">
          <Textarea name="reason" required minLength={3} rows={2} />
        </Field>
      </FormDialog>
    </>
  );
}
