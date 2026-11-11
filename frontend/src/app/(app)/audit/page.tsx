"use client";

import { useState } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pagination, TableCard } from "@/components/common";
import { NativeSelect } from "@/components/form";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ROLE_LABEL, type Tone } from "@/lib/constants";
import { StatusBadge } from "@/components/common";
import { formatDateTime } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import type { AuditLog, Paged } from "@/lib/types";

const ACTION: Record<string, { label: string; tone: Tone }> = {
  CREATE: { label: "Yaratdi", tone: "success" },
  UPDATE: { label: "O‘zgartirdi", tone: "info" },
  DELETE: { label: "O‘chirdi", tone: "danger" },
  LOGIN: { label: "Kirdi", tone: "muted" },
};

const ENTITY: Record<string, string> = {
  auth: "Tizim",
  companies: "Kompaniyalar",
  users: "Xodimlar",
  projects: "Loyihalar",
  blocks: "Bloklar",
  apartments: "Xonadonlar",
  clients: "Mijozlar",
  leads: "Lidlar",
  bookings: "Bronlar",
  contracts: "Shartnomalar",
  finance: "Moliya",
  warehouse: "Ombor",
  construction: "Qurilish",
  dashboard: "Dashboard",
};

export default function AuditPage() {
  const [entity, setEntity] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, isLoading, refetch } = useApi<Paged<AuditLog>>("/audit", {
    entity,
    action,
    from: from ? new Date(from).toISOString() : undefined,
    page,
    limit: 30,
  });

  return (
    <>
      <PageHeader title="Audit" description="Kim, qachon va qaysi ma’lumotni o‘zgartirgani haqida to‘liq xronologiya" />
      <div className="mb-4 flex flex-wrap gap-2">
        <NativeSelect value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); }} className="w-44" aria-label="Bo‘lim">
          <option value="">Barcha bo‘limlar</option>
          {Object.entries(ENTITY).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} className="w-40" aria-label="Amal">
          <option value="">Barcha amallar</option>
          {Object.entries(ACTION).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </NativeSelect>
        <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="w-40" aria-label="Sanadan" />
      </div>

      {error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : isLoading ? (
        <LoadingBlock />
      ) : !data?.items.length ? (
        <EmptyState title="Yozuvlar yo‘q" />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vaqt</TableHead>
                  <TableHead>Xodim</TableHead>
                  <TableHead>Amal</TableHead>
                  <TableHead>Bo‘lim</TableHead>
                  <TableHead className="hidden lg:table-cell">Ma’lumot</TableHead>
                  <TableHead className="hidden md:table-cell">IP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="tabular whitespace-nowrap">{formatDateTime(l.createdAt)}</TableCell>
                    <TableCell>
                      {l.user?.fullName ?? "—"}
                      {l.user && <span className="block text-xs text-muted-foreground">{ROLE_LABEL[l.user.role]}</span>}
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={ACTION[l.action]?.tone ?? "muted"}>{ACTION[l.action]?.label ?? l.action}</StatusBadge>
                    </TableCell>
                    <TableCell>
                      {ENTITY[l.entity] ?? l.entity}
                      {l.path && <span className="block max-w-56 truncate font-mono text-[11px] text-muted-foreground">{l.method} {l.path}</span>}
                    </TableCell>
                    <TableCell className="hidden max-w-md lg:table-cell">
                      {l.payload && Object.keys(l.payload as object).length ? (
                        <code className="line-clamp-2 text-[11px] break-all text-muted-foreground">{JSON.stringify(l.payload)}</code>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden font-mono text-xs text-muted-foreground md:table-cell">{l.ip ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
          <Pagination page={page} limit={30} total={data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}
