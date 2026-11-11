"use client";

import { AlertTriangle, Building2, CircleDollarSign, FileSignature, Send, TrendingUp, Users, Wallet } from "lucide-react";
import { useState } from "react";
import { MonthlyCashChart, type MonthlyRow } from "@/components/charts";
import { ErrorBlock, LoadingBlock, PageHeader, StatCard } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";
import { ACCOUNT_TYPE, APARTMENT_STATUS, LEAD_STATUS, LEAD_STATUSES } from "@/lib/constants";
import { formatMoney } from "@/lib/format";
import { useApi, useApiMutation } from "@/lib/hooks";
import type { ApartmentStatus, CashAccount, Currency, MoneyRow } from "@/lib/types";
import { cn } from "@/lib/utils";

interface CompanyDash {
  apartments: { total: number; byStatus: Partial<Record<ApartmentStatus, number>>; soldPercent: number };
  salesMonth: { currency: Currency; count: number; amount: string }[];
  cashMonth: MoneyRow[];
  receivable: { currency: Currency; amount: string }[];
  overdue: { contracts: number; byCurrency: Partial<Record<Currency, string>> };
  leads: Partial<Record<string, number>>;
  accounts: CashAccount[];
  monthly: MonthlyRow[];
}

interface AdminDash {
  companies: number;
  activeCompanies: number;
  projects: number;
  users: number;
  contracts: number;
  month: MoneyRow[];
  byCompany: (MoneyRow & { companyId: string; company?: string })[];
}

/** Valyutalar bo'yicha summalarni bitta qatorda ko'rsatish */
const multi = (rows: { currency: Currency; amount: string | null }[]) =>
  rows.filter((r) => Number(r.amount)).map((r) => formatMoney(r.amount, r.currency)).join(" · ") || "0";

function CompanyDashboard() {
  const role = useAuth((s) => s.user?.role);
  const { data, error, isLoading, refetch } = useApi<CompanyDash>("/dashboard");
  const [currency, setCurrency] = useState<Currency>("USD");
  const send = useApiMutation(() => api.post<{ sent: boolean; reason?: string }>("/dashboard/daily-report/send"), {
    success: (r) => (r.sent ? "Svodka Telegramga yuborildi" : r.reason ?? "Yuborilmadi"),
  });

  if (error) return <ErrorBlock error={error} onRetry={refetch} />;
  if (isLoading || !data) return <LoadingBlock rows={6} />;

  const income = data.cashMonth.filter((c) => c.type === "INCOME");
  const expense = data.cashMonth.filter((c) => c.type === "EXPENSE");
  const overdueRows = Object.entries(data.overdue.byCurrency).map(([c, a]) => ({ currency: c as Currency, amount: a ?? "0" }));
  const leadsTotal = LEAD_STATUSES.reduce((s, k) => s + (data.leads[k] ?? 0), 0);
  const leadsMax = Math.max(1, ...LEAD_STATUSES.map((k) => data.leads[k] ?? 0));
  const order: ApartmentStatus[] = ["SOLD", "BOOKED", "FREE", "NOT_FOR_SALE"];

  return (
    <>
      <PageHeader
        title="Boshqaruv paneli"
        description="Joriy oy bo‘yicha asosiy ko‘rsatkichlar"
        actions={
          (role === "DIRECTOR" || role === "SUPER_ADMIN") && (
            <Button variant="outline" onClick={() => send.mutate(undefined)} disabled={send.isPending}>
              <Send /> Svodkani Telegramga yuborish
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Sotilgan xonadonlar"
          icon={<Building2 />}
          value={`${data.apartments.soldPercent}%`}
          hint={`${data.apartments.byStatus.SOLD ?? 0} / ${data.apartments.total} ta`}
        />
        <StatCard
          label="Oylik sotuv"
          icon={<FileSignature />}
          value={data.salesMonth.reduce((s, r) => s + r.count, 0) + " ta"}
          hint={multi(data.salesMonth)}
        />
        <StatCard label="Oylik kirim" icon={<TrendingUp />} value={multi(income)} hint={`Chiqim: ${multi(expense)}`} />
        <StatCard
          label="Muddati o‘tgan qarz"
          icon={<AlertTriangle />}
          tone={overdueRows.length ? "danger" : "default"}
          value={multi(overdueRows)}
          hint={`${data.overdue.contracts} ta shartnoma · Debitorlik: ${multi(data.receivable)}`}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Kirim va chiqim</CardTitle>
            <CardDescription>Oxirgi 12 oy, {currency}</CardDescription>
            <div className="col-start-2 row-span-2 row-start-1 self-start justify-self-end">
              <div className="flex rounded-lg border p-0.5" role="group" aria-label="Valyuta">
                {(["USD", "UZS"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={currency === c}
                    onClick={() => setCurrency(c)}
                    className={cn("rounded-md px-2.5 py-0.5 text-xs", currency === c ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <MonthlyCashChart rows={data.monthly} currency={currency} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Xonadonlar holati</CardTitle>
            <CardDescription>{data.apartments.total} ta xonadon</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex h-3 gap-0.5 overflow-hidden rounded-full">
              {order.map((k) =>
                data.apartments.byStatus[k] ? (
                  <div
                    key={k}
                    className={APARTMENT_STATUS[k].dot}
                    style={{ width: `${((data.apartments.byStatus[k] ?? 0) / Math.max(1, data.apartments.total)) * 100}%` }}
                  />
                ) : null,
              )}
            </div>
            <ul className="mt-4 grid gap-2 text-sm">
              {order.map((k) => (
                <li key={k} className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span className={cn("size-2.5 rounded-full", APARTMENT_STATUS[k].dot)} />
                    {APARTMENT_STATUS[k].label}
                  </span>
                  <span className="tabular font-medium">{data.apartments.byStatus[k] ?? 0}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Sotuv voronkasi</CardTitle>
            <CardDescription>{leadsTotal} ta lid</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2.5">
              {LEAD_STATUSES.map((k) => {
                const v = data.leads[k] ?? 0;
                return (
                  <li key={k} className="grid grid-cols-[120px_1fr_40px] items-center gap-3 text-sm">
                    <span className="truncate text-muted-foreground">{LEAD_STATUS[k].label}</span>
                    <div className="h-2 rounded-full bg-muted">
                      <div className="h-2 rounded-full bg-series-1" style={{ width: `${(v / leadsMax) * 100}%` }} />
                    </div>
                    <span className="tabular text-right font-medium">{v}</span>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Kassa qoldiqlari</CardTitle>
            <CardDescription>Faol schetlar</CardDescription>
          </CardHeader>
          <CardContent>
            {data.accounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">Schetlar yo‘q</p>
            ) : (
              <ul className="divide-y">
                {data.accounts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="flex items-center gap-2">
                      <Wallet className="size-4 text-muted-foreground" />
                      {a.name}
                      <span className="text-xs text-muted-foreground">{ACCOUNT_TYPE[a.type]}</span>
                    </span>
                    <span className="tabular font-semibold">{formatMoney(a.balance, a.currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function AdminDashboard() {
  const { data, error, isLoading, refetch } = useApi<AdminDash>("/dashboard/admin");
  if (error) return <ErrorBlock error={error} onRetry={refetch} />;
  if (isLoading || !data) return <LoadingBlock rows={6} />;

  const companies = [...new Map(data.byCompany.map((r) => [r.companyId, r.company ?? "—"])).entries()];
  const cell = (id: string, type: string) =>
    multi(data.byCompany.filter((r) => r.companyId === id && r.type === type));

  return (
    <>
      <PageHeader title="Xolding paneli" description="Barcha kompaniyalar bo‘yicha. Yuqoridan kompaniyani tanlab, uning paneliga o‘ting." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Kompaniyalar" icon={<Building2 />} value={data.companies} hint={`${data.activeCompanies} ta faol`} />
        <StatCard label="Loyihalar" value={data.projects} />
        <StatCard label="Foydalanuvchilar" icon={<Users />} value={data.users} />
        <StatCard label="Shartnomalar" icon={<FileSignature />} value={data.contracts} />
        <StatCard
          label="Oylik kirim"
          icon={<CircleDollarSign />}
          value={multi(data.month.filter((m) => m.type === "INCOME"))}
          hint={`Chiqim: ${multi(data.month.filter((m) => m.type === "EXPENSE"))}`}
        />
      </div>
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Kompaniyalar kesimida (joriy oy)</CardTitle>
        </CardHeader>
        <CardContent>
          {companies.length === 0 ? (
            <p className="text-sm text-muted-foreground">Bu oy tranzaksiyalar yo‘q</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kompaniya</TableHead>
                  <TableHead className="text-right">Kirim</TableHead>
                  <TableHead className="text-right">Chiqim</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {companies.map(([id, name]) => (
                  <TableRow key={id}>
                    <TableCell className="font-medium">{name}</TableCell>
                    <TableCell className="tabular text-right">{cell(id, "INCOME")}</TableCell>
                    <TableCell className="tabular text-right">{cell(id, "EXPENSE")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}

export default function DashboardPage() {
  const { user, activeCompanyId } = useAuth();
  if (user?.role === "SUPER_ADMIN" && !activeCompanyId) return <AdminDashboard />;
  return <CompanyDashboard />;
}
