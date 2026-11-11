"use client";

import { MessageSquare, Phone } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pagination, SearchInput, StatusBadge, TableCard } from "@/components/common";
import { NativeSelect } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import { SCHEDULE_STATUS } from "@/lib/constants";
import { formatDate, formatMoney, toInputDate } from "@/lib/format";
import { useApi, useApiMutation, useDebounced } from "@/lib/hooks";
import type { Currency, Debtor, Paged, ScheduleStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ScheduleItem {
  id: string;
  index: number;
  dueDate: string;
  amount: string;
  paidAmount: string;
  status: ScheduleStatus;
  contract: { id: string; number: string; currency: Currency; client: { fullName: string; phone: string } };
}

function Debtors() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, error, isLoading, refetch } = useApi<Paged<Debtor>>("/finance/debtors", { search: q, page, limit: 20 });
  const remind = useApiMutation((contractId: string) => api.post<{ sent: boolean }>(`/finance/debtors/${contractId}/remind`), {
    success: (r) => (r.sent ? "SMS eslatma yuborildi" : "SMS yuborilmadi"),
  });

  return (
    <>
      <div className="mb-4">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Mijoz, telefon yoki shartnoma" />
      </div>
      {error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : isLoading ? (
        <LoadingBlock />
      ) : !data?.items.length ? (
        <EmptyState title="Muddati o‘tgan qarzdorlik yo‘q" description="Barcha mijozlar to‘lovlarni o‘z vaqtida amalga oshirmoqda." />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mijoz</TableHead>
                  <TableHead>Shartnoma</TableHead>
                  <TableHead className="hidden lg:table-cell">Xonadon</TableHead>
                  <TableHead className="text-right">Muddati o‘tgan</TableHead>
                  <TableHead className="text-right">Kechikish</TableHead>
                  <TableHead className="w-28" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((d) => (
                  <TableRow key={d.contract.id}>
                    <TableCell>
                      <span className="font-medium">{d.contract.client.fullName}</span>
                      <a href={`tel:${d.contract.client.phone}`} className="tabular flex items-center gap-1 text-xs text-muted-foreground hover:text-primary">
                        <Phone className="size-3" /> {d.contract.client.phone}
                      </a>
                    </TableCell>
                    <TableCell>
                      <Link href={`/contracts/${d.contract.id}`} className="font-medium hover:underline">
                        № {d.contract.number}
                      </Link>
                      <span className="block text-xs text-muted-foreground">{d.contract.manager.fullName}</span>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {d.contract.apartment.project.name}, {d.contract.apartment.block.name}-blok №{d.contract.apartment.number}
                    </TableCell>
                    <TableCell className="tabular text-right font-semibold text-destructive">
                      {formatMoney(d.overdueAmount, d.contract.currency)}
                      <span className="block text-xs font-normal text-muted-foreground">{d.overdueCount} ta to‘lov</span>
                    </TableCell>
                    <TableCell className="tabular text-right">
                      <span className={cn("font-medium", d.daysOverdue > 30 && "text-destructive")}>{d.daysOverdue} kun</span>
                      <span className="block text-xs text-muted-foreground">{formatDate(d.oldestDueDate)} dan</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => remind.mutate(d.contract.id)} disabled={remind.isPending}>
                        <MessageSquare /> SMS
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
          <Pagination page={page} limit={20} total={data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}

function Schedules() {
  const today = new Date();
  const [from, setFrom] = useState(toInputDate(today));
  const [to, setTo] = useState(toInputDate(new Date(today.getFullYear(), today.getMonth() + 1, 0)));
  const [status, setStatus] = useState<ScheduleStatus | "">("");
  const [page, setPage] = useState(1);
  const { data, error, isLoading, refetch } = useApi<Paged<ScheduleItem>>("/finance/schedules", {
    from: from ? new Date(from).toISOString() : undefined,
    to: to ? new Date(to + "T23:59:59").toISOString() : undefined,
    status,
    page,
    limit: 25,
  });

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="w-40" aria-label="Dan" />
        <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="w-40" aria-label="Gacha" />
        <NativeSelect value={status} onChange={(e) => { setStatus(e.target.value as ScheduleStatus); setPage(1); }} className="w-44" aria-label="Holat">
          <option value="">Barcha holatlar</option>
          {Object.entries(SCHEDULE_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      {error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : isLoading ? (
        <LoadingBlock />
      ) : !data?.items.length ? (
        <EmptyState title="Bu davrda to‘lovlar rejalashtirilmagan" />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sana</TableHead>
                  <TableHead>Mijoz</TableHead>
                  <TableHead>Shartnoma</TableHead>
                  <TableHead className="text-right">Summa</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">To‘langan</TableHead>
                  <TableHead className="text-right">Holat</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="tabular">{formatDate(s.dueDate)}</TableCell>
                    <TableCell>
                      {s.contract.client.fullName}
                      <span className="tabular block text-xs text-muted-foreground">{s.contract.client.phone}</span>
                    </TableCell>
                    <TableCell>
                      <Link href={`/contracts/${s.contract.id}`} className="hover:underline">
                        № {s.contract.number}
                      </Link>
                      <span className="block text-xs text-muted-foreground">{s.index === 0 ? "Boshlang‘ich" : `${s.index}-oy`}</span>
                    </TableCell>
                    <TableCell className="tabular text-right font-medium">{formatMoney(s.amount, s.contract.currency)}</TableCell>
                    <TableCell className="tabular hidden text-right text-muted-foreground sm:table-cell">{formatMoney(s.paidAmount, s.contract.currency)}</TableCell>
                    <TableCell className="text-right">
                      <StatusBadge tone={SCHEDULE_STATUS[s.status].tone}>{SCHEDULE_STATUS[s.status].label}</StatusBadge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
          <Pagination page={page} limit={25} total={data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}

export default function DebtorsPage() {
  return (
    <>
      <PageHeader title="Qarzdorlar va to‘lov grafiklari" description="Muddati o‘tgan to‘lovlar, SMS eslatmalar va kutilayotgan tushumlar" />
      <Tabs defaultValue="debtors">
        <TabsList className="mb-4">
          <TabsTrigger value="debtors">Qarzdorlar</TabsTrigger>
          <TabsTrigger value="schedules">To‘lov grafiklari</TabsTrigger>
        </TabsList>
        <TabsContent value="debtors">
          <Debtors />
        </TabsContent>
        <TabsContent value="schedules">
          <Schedules />
        </TabsContent>
      </Tabs>
    </>
  );
}
