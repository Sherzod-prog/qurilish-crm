"use client";

import { Building2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pagination, SearchInput, StatusBadge, TableCard } from "@/components/common";
import { NativeSelect } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CONTRACT_STATUS } from "@/lib/constants";
import { formatDate, formatMoney } from "@/lib/format";
import { useApi, useDebounced } from "@/lib/hooks";
import type { Contract, ContractStatus, Paged } from "@/lib/types";

export default function ContractsPage() {
  const router = useRouter();
  const [status, setStatus] = useState<ContractStatus | "">("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, error, isLoading, refetch } = useApi<Paged<Contract>>("/contracts", { status, search: q, page, limit: 20 });

  return (
    <>
      <PageHeader
        title="Shartnomalar"
        description="Yangi shartnoma shaxmatkadan xonadonni tanlash orqali tuziladi"
        actions={
          <Button variant="outline" nativeButton={false} render={<Link href="/projects" />}>
            <Building2 /> Shaxmatkaga o‘tish
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Raqam, mijoz yoki telefon" />
        <NativeSelect value={status} onChange={(e) => { setStatus(e.target.value as ContractStatus); setPage(1); }} className="w-48" aria-label="Holat">
          <option value="">Barcha holatlar</option>
          {Object.entries(CONTRACT_STATUS).map(([k, v]) => (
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
        <EmptyState title="Shartnomalar topilmadi" />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>№</TableHead>
                  <TableHead>Mijoz</TableHead>
                  <TableHead className="hidden lg:table-cell">Xonadon</TableHead>
                  <TableHead className="text-right">Summa</TableHead>
                  <TableHead className="hidden w-44 md:table-cell">To‘langan</TableHead>
                  <TableHead>Holat</TableHead>
                  <TableHead className="hidden sm:table-cell">Sana</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((c) => {
                  const pct = Math.min(100, (Number(c.paidAmount) / Math.max(1, Number(c.totalAmount))) * 100);
                  return (
                    <TableRow key={c.id} className="cursor-pointer" onClick={() => router.push(`/contracts/${c.id}`)}>
                      <TableCell className="font-medium">
                        <Link href={`/contracts/${c.id}`} className="hover:underline" onClick={(e) => e.stopPropagation()}>
                          {c.number}
                        </Link>
                      </TableCell>
                      <TableCell>
                        {c.client.fullName}
                        <span className="tabular block text-xs text-muted-foreground">{c.client.phone}</span>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        №{c.apartment.number} · {c.apartment.rooms} xona
                        <span className="block text-xs text-muted-foreground">
                          {c.apartment.project.name}, {c.apartment.block.name}-blok
                        </span>
                      </TableCell>
                      <TableCell className="tabular text-right font-medium">{formatMoney(c.totalAmount, c.currency)}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="flex items-center gap-2">
                          <Progress value={pct} className="[&_[data-slot=progress-track]]:h-1.5 flex-1" aria-label="To‘lov foizi" />
                          <span className="tabular w-10 text-right text-xs text-muted-foreground">{pct.toFixed(0)}%</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={CONTRACT_STATUS[c.status].tone}>{CONTRACT_STATUS[c.status].label}</StatusBadge>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground sm:table-cell">{formatDate(c.signedAt)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableCard>
          <Pagination page={page} limit={20} total={data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}
