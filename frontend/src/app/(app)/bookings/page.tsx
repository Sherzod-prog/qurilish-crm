"use client";

import { CalendarPlus, XCircle } from "lucide-react";
import { useState } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pagination, SearchInput, StatusBadge, TableCard } from "@/components/common";
import { Field, NativeSelect } from "@/components/form";
import { ConfirmDialog, FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { BOOKING_STATUS } from "@/lib/constants";
import { formatDateTime, relativeDays, toInputDate } from "@/lib/format";
import { useApi, useApiMutation, useDebounced } from "@/lib/hooks";
import type { Booking, BookingStatus, Paged } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function BookingsPage() {
  const [status, setStatus] = useState<BookingStatus | "">("ACTIVE");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());
  const q = useDebounced(search);
  const { data, error, isLoading, refetch } = useApi<Paged<Booking>>("/bookings", { status, search: q, page, limit: 20 });
  const [extend, setExtend] = useState<Booking | null>(null);
  const [cancel, setCancel] = useState<Booking | null>(null);
  const inv = ["/bookings", "/projects", "/apartments", "/dashboard"];
  const extendM = useApiMutation((b: { id: string; expiresAt: string }) => api.patch(`/bookings/${b.id}/extend`, { expiresAt: b.expiresAt }), {
    invalidate: inv,
    success: "Bron muddati uzaytirildi",
  });
  const cancelM = useApiMutation((id: string) => api.patch(`/bookings/${id}/cancel`), { invalidate: inv, success: "Bron bekor qilindi" });

  return (
    <>
      <PageHeader title="Bronlar" description="Muddati tugagan bronlar tizim tomonidan avtomatik bekor qilinadi" />
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Mijoz ismi yoki telefon" />
        <NativeSelect value={status} onChange={(e) => { setStatus(e.target.value as BookingStatus); setPage(1); }} className="w-48" aria-label="Holat">
          <option value="">Barcha holatlar</option>
          {Object.entries(BOOKING_STATUS).map(([k, v]) => (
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
        <EmptyState title="Bronlar yo‘q" description="Shaxmatkadan xonadonni tanlab bron qilishingiz mumkin." />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Xonadon</TableHead>
                  <TableHead>Mijoz</TableHead>
                  <TableHead className="hidden md:table-cell">Menejer</TableHead>
                  <TableHead>Muddat</TableHead>
                  <TableHead>Holat</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((b) => {
                  const soon = b.status === "ACTIVE" && new Date(b.expiresAt).getTime() - now < 86_400_000;
                  return (
                    <TableRow key={b.id}>
                      <TableCell>
                        <span className="font-medium">№{b.apartment.number}</span>
                        <span className="block text-xs text-muted-foreground">
                          {b.apartment.project.name} · {b.apartment.block.name}-blok
                        </span>
                      </TableCell>
                      <TableCell>
                        {b.client.fullName}
                        <span className="tabular block text-xs text-muted-foreground">{b.client.phone}</span>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{b.user.fullName}</TableCell>
                      <TableCell className={cn("tabular", soon && "font-medium text-destructive")}>
                        {formatDateTime(b.expiresAt)}
                        {b.status === "ACTIVE" && <span className="block text-xs font-normal text-muted-foreground">{relativeDays(b.expiresAt)}</span>}
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={BOOKING_STATUS[b.status].tone}>{BOOKING_STATUS[b.status].label}</StatusBadge>
                      </TableCell>
                      <TableCell>
                        {b.status === "ACTIVE" && (
                          <div className="flex justify-end gap-1">
                            <Button size="icon-sm" variant="ghost" onClick={() => setExtend(b)} aria-label="Muddatni uzaytirish">
                              <CalendarPlus />
                            </Button>
                            <Button size="icon-sm" variant="ghost" onClick={() => setCancel(b)} aria-label="Bekor qilish">
                              <XCircle />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableCard>
          <Pagination page={page} limit={20} total={data.total} onPage={setPage} />
        </>
      )}

      <FormDialog
        open={!!extend}
        onOpenChange={(o) => !o && setExtend(null)}
        title="Bron muddatini uzaytirish"
        onSubmit={(d) => extendM.mutateAsync({ id: extend!.id, expiresAt: new Date(d.expiresAt + "T23:59:00").toISOString() })}
      >
        <Field label="Yangi muddat">
          <Input name="expiresAt" type="date" required min={toInputDate()} defaultValue={extend ? toInputDate(new Date(new Date(extend.expiresAt).getTime() + 2 * 86_400_000)) : ""} />
        </Field>
      </FormDialog>
      <ConfirmDialog
        open={!!cancel}
        onOpenChange={(o) => !o && setCancel(null)}
        title="Bronni bekor qilasizmi?"
        description={cancel && `№${cancel.apartment.number} xonadon “Bo‘sh” holatiga qaytadi.`}
        destructive
        confirmLabel="Bekor qilish"
        onConfirm={() => cancelM.mutateAsync(cancel!.id)}
      />
    </>
  );
}
