"use client";

import { ArrowLeft, Ban, Download, Wallet } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ErrorBlock, KeyValue, LoadingBlock, PageHeader, Spinner, StatCard, StatusBadge } from "@/components/common";
import { Field, NativeSelect } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { CONTRACT_STATUS, SCHEDULE_STATUS } from "@/lib/constants";
import { formatDate, formatMoney, formatNumber, toInputDate } from "@/lib/format";
import { useApi, useApiMutation, useRole } from "@/lib/hooks";
import { canAccess } from "@/lib/nav";
import type { CashAccount, Contract } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function ContractPage() {
  const { id } = useParams<{ id: string }>();
  const role = useRole();
  const canPay = canAccess(role, ["DIRECTOR", "CASHIER"]);
  const canCancel = canAccess(role, ["DIRECTOR"]);
  const { data: c, error, isLoading, refetch } = useApi<Contract>(`/contracts/${id}`);
  const { data: accounts } = useApi<CashAccount[]>(canPay ? "/finance/accounts" : null);
  const [payOpen, setPayOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [accountId, setAccountId] = useState("");
  const [downloading, setDownloading] = useState(false);

  const inv = ["/contracts", "/finance", "/dashboard", "/projects", "/apartments"];
  const pay = useApiMutation((b: object) => api.post("/finance/transactions", b), { invalidate: inv, success: "To‘lov qabul qilindi" });
  const cancel = useApiMutation((reason: string) => api.patch(`/contracts/${id}/cancel`, { reason }), {
    invalidate: inv,
    success: "Shartnoma bekor qilindi",
  });

  if (error) return <ErrorBlock error={error} onRetry={refetch} />;
  if (isLoading || !c) return <LoadingBlock rows={8} />;

  const cur = c.currency;
  const pct = Math.min(100, (Number(c.paidAmount) / Math.max(1, Number(c.totalAmount))) * 100);
  const account = accounts?.find((a) => a.id === accountId);
  const needRate = account && account.currency !== cur;
  const nextDue = c.schedule?.find((s) => s.status !== "PAID");

  async function download() {
    setDownloading(true);
    try {
      await api.download(`/contracts/${id}/document`, `Shartnoma_${c!.number}.docx`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      <PageHeader
        title={`Shartnoma № ${c.number}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={CONTRACT_STATUS[c.status].tone}>{CONTRACT_STATUS[c.status].label}</StatusBadge>
            {formatDate(c.signedAt)} · menejer: {c.manager.fullName}
          </span>
        }
        actions={
          <>
            <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/contracts" />}>
              <ArrowLeft /> Ro‘yxat
            </Button>
            <Button variant="outline" onClick={download} disabled={downloading}>
              {downloading ? <Spinner /> : <Download />} Word (.docx)
            </Button>
            {canPay && c.status === "ACTIVE" && (
              <Button onClick={() => setPayOpen(true)}>
                <Wallet /> To‘lov qabul qilish
              </Button>
            )}
            {canCancel && c.status !== "CANCELLED" && (
              <Button variant="destructive" onClick={() => setCancelOpen(true)}>
                <Ban /> Bekor qilish
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Shartnoma summasi" value={formatMoney(c.totalAmount, cur)} hint={`Chegirma: ${formatMoney(c.discount, cur)}`} />
        <StatCard label="To‘langan" value={formatMoney(c.paidAmount, cur)} tone="success" hint={`${pct.toFixed(1)}%`} />
        <StatCard label="Qoldiq" value={formatMoney(c.debt, cur)} hint={nextDue ? `Keyingi to‘lov: ${formatDate(nextDue.dueDate)}` : "To‘liq to‘langan"} />
        <StatCard label="Muddati o‘tgan" value={formatMoney(c.overdue, cur)} tone={Number(c.overdue) > 0 ? "danger" : "default"} />
      </div>
      <Progress value={pct} className="mt-4 [&_[data-slot=progress-track]]:h-2" aria-label="To‘lov foizi" />

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Mijoz</CardTitle>
            </CardHeader>
            <CardContent>
              <KeyValue label="F.I.Sh">{c.client.fullName}</KeyValue>
              <KeyValue label="Telefon">{c.client.phone}</KeyValue>
              <KeyValue label="Pasport">{c.client.passportSeries ?? "—"}</KeyValue>
              <KeyValue label="JSHSHIR">{c.client.pinfl ?? "—"}</KeyValue>
              <KeyValue label="Manzil">{c.client.address ?? "—"}</KeyValue>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Xonadon</CardTitle>
            </CardHeader>
            <CardContent>
              <KeyValue label="Obyekt">{c.apartment.project.name}</KeyValue>
              <KeyValue label="Blok / №">
                {c.apartment.block.name}-blok, №{c.apartment.number}
              </KeyValue>
              <KeyValue label="Xonalar">{c.apartment.rooms}</KeyValue>
              <KeyValue label="Maydon">{formatNumber(c.area)} m²</KeyValue>
              <KeyValue label="1 m² narxi">{formatMoney(c.pricePerM2, cur)}</KeyValue>
              <KeyValue label="Boshlang‘ich to‘lov">{formatMoney(c.downPayment, cur)}</KeyValue>
              <KeyValue label="Muddat">{c.months ? `${c.months} oy` : "To‘liq to‘lov"}</KeyValue>
            </CardContent>
          </Card>
          {c.note && (
            <Card>
              <CardContent className="text-sm whitespace-pre-line text-muted-foreground">{c.note}</CardContent>
            </Card>
          )}
        </div>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>To‘lov grafigi</CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">№</TableHead>
                  <TableHead>Sana</TableHead>
                  <TableHead className="text-right">Summa</TableHead>
                  <TableHead className="text-right">To‘langan</TableHead>
                  <TableHead className="pr-4 text-right">Holat</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {c.schedule?.map((s) => (
                  <TableRow key={s.id} className={cn(s.status === "OVERDUE" && "bg-destructive/5")}>
                    <TableCell className="pl-4 text-muted-foreground">{s.index === 0 ? "Boshlang‘ich" : s.index}</TableCell>
                    <TableCell className="tabular">{formatDate(s.dueDate)}</TableCell>
                    <TableCell className="tabular text-right">{formatMoney(s.amount, cur)}</TableCell>
                    <TableCell className="tabular text-right text-muted-foreground">{formatMoney(s.paidAmount, cur)}</TableCell>
                    <TableCell className="pr-4 text-right">
                      <StatusBadge tone={SCHEDULE_STATUS[s.status].tone}>{SCHEDULE_STATUS[s.status].label}</StatusBadge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>To‘lovlar tarixi</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {!c.transactions?.length ? (
            <p className="px-4 text-sm text-muted-foreground">Hali to‘lovlar yo‘q</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Sana</TableHead>
                  <TableHead>Kassa</TableHead>
                  <TableHead className="text-right">Summa</TableHead>
                  <TableHead className="pr-4 text-right">Shartnoma valyutasida</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {c.transactions.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="tabular pl-4">{formatDate(t.date)}</TableCell>
                    <TableCell>{t.account.name}</TableCell>
                    <TableCell className="tabular text-right">{formatMoney(t.amount, t.currency)}</TableCell>
                    <TableCell className="tabular pr-4 text-right font-medium">{formatMoney(t.contractAmount ?? t.amount, cur)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <FormDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        title="To‘lov qabul qilish"
        description={`${c.client.fullName} · № ${c.number}. To‘lov grafikka eng eski muddatdan boshlab taqsimlanadi.`}
        submitLabel="Qabul qilish"
        onSubmit={(d) =>
          pay.mutateAsync({
            accountId: d.accountId,
            type: "INCOME",
            amount: Number(d.amount),
            contractId: c.id,
            ...(d.exchangeRate && { exchangeRate: Number(d.exchangeRate) }),
            ...(d.date && { date: new Date(d.date).toISOString() }),
            ...(d.description && { description: d.description }),
          })
        }
      >
        <Field label="Kassa / schet">
          <NativeSelect name="accountId" required value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">— Tanlang —</option>
            {accounts
              ?.filter((a) => a.isActive)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.currency}) — {formatMoney(a.balance, a.currency)}
                </option>
              ))}
          </NativeSelect>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Summa${account ? `, ${account.currency}` : ""}`}>
            <Input name="amount" type="number" step="0.01" min={0.01} required defaultValue={nextDue && !needRate ? Number(nextDue.amount) - Number(nextDue.paidAmount) : undefined} />
          </Field>
          <Field label="Sana">
            <Input name="date" type="date" defaultValue={toInputDate()} />
          </Field>
        </div>
        {needRate && (
          <Field label="Kurs: 1 USD = ? so‘m" hint={`Kassa ${account.currency}, shartnoma ${cur} — summa kurs bo‘yicha aylantiriladi`}>
            <Input name="exchangeRate" type="number" step="0.01" min={1} required placeholder="12750" />
          </Field>
        )}
        <Field label="Izoh">
          <Textarea name="description" rows={2} />
        </Field>
      </FormDialog>

      <FormDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Shartnomani bekor qilish"
        description="Xonadon “Bo‘sh” holatiga qaytadi. Qabul qilingan to‘lovlarni qaytarish kassa orqali alohida rasmiylashtiriladi."
        submitLabel="Bekor qilish"
        onSubmit={(d) => cancel.mutateAsync(d.reason)}
      >
        <Field label="Sabab">
          <Textarea name="reason" required rows={3} />
        </Field>
      </FormDialog>
    </>
  );
}
