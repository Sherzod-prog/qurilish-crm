"use client";

import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pagination, SearchInput, TableCard } from "@/components/common";
import { Field, clean } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatDate, toInputDate } from "@/lib/format";
import { useApi, useApiMutation, useDebounced, useRole } from "@/lib/hooks";
import { canAccess } from "@/lib/nav";
import type { Client, Paged } from "@/lib/types";

export default function ClientsPage() {
  const role = useRole();
  const canEdit = canAccess(role, ["DIRECTOR", "SALES_HEAD", "SALES_MANAGER"]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, error, isLoading, refetch } = useApi<Paged<Client>>("/clients", { search: q, page, limit: 20 });
  const [editing, setEditing] = useState<Client | "new" | null>(null);

  const save = useApiMutation(
    (d: Record<string, string>) => {
      const body = clean({ ...d, birthDate: d.birthDate ? new Date(d.birthDate).toISOString() : "" });
      return editing && editing !== "new" ? api.patch(`/clients/${editing.id}`, body) : api.post("/clients", body);
    },
    { invalidate: ["/clients"], success: "Mijoz saqlandi" },
  );
  const c = editing && editing !== "new" ? editing : null;

  return (
    <>
      <PageHeader
        title="Mijozlar"
        description="Xaridorlar bazasi"
        actions={
          canEdit && (
            <Button onClick={() => setEditing("new")}>
              <Plus /> Yangi mijoz
            </Button>
          )
        }
      />
      <div className="mb-4">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Ism, telefon yoki pasport" />
      </div>

      {error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : isLoading ? (
        <LoadingBlock />
      ) : !data?.items.length ? (
        <EmptyState title="Mijozlar topilmadi" />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>F.I.Sh</TableHead>
                  <TableHead>Telefon</TableHead>
                  <TableHead className="hidden md:table-cell">Pasport</TableHead>
                  <TableHead className="hidden lg:table-cell">Manzil</TableHead>
                  <TableHead className="text-right">Shartnomalar</TableHead>
                  <TableHead className="hidden sm:table-cell">Qo‘shilgan</TableHead>
                  {canEdit && <TableHead className="w-10" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((cl) => (
                  <TableRow key={cl.id}>
                    <TableCell className="font-medium">{cl.fullName}</TableCell>
                    <TableCell className="tabular">{cl.phone}</TableCell>
                    <TableCell className="hidden md:table-cell">{cl.passportSeries ?? "—"}</TableCell>
                    <TableCell className="hidden max-w-60 truncate lg:table-cell">{cl.address ?? "—"}</TableCell>
                    <TableCell className="tabular text-right">{cl._count?.contracts ?? 0}</TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">{formatDate(cl.createdAt)}</TableCell>
                    {canEdit && (
                      <TableCell>
                        <Button size="icon-sm" variant="ghost" onClick={() => setEditing(cl)} aria-label="Tahrirlash">
                          <Pencil />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
          <Pagination page={page} limit={20} total={data.total} onPage={setPage} />
        </>
      )}

      <FormDialog
        key={c?.id ?? "new"}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title={c ? "Mijozni tahrirlash" : "Yangi mijoz"}
        onSubmit={(d) => save.mutateAsync(d)}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="F.I.Sh" className="sm:col-span-2">
            <Input name="fullName" defaultValue={c?.fullName} required minLength={3} />
          </Field>
          <Field label="Telefon">
            <Input name="phone" defaultValue={c?.phone} required placeholder="+998901234567" />
          </Field>
          <Field label="Qo‘shimcha telefon">
            <Input name="extraPhone" defaultValue={c?.extraPhone ?? ""} />
          </Field>
          <Field label="Pasport seriya va raqami">
            <Input name="passportSeries" defaultValue={c?.passportSeries ?? ""} placeholder="AA1234567" />
          </Field>
          <Field label="JSHSHIR (PINFL)">
            <Input name="pinfl" defaultValue={c?.pinfl ?? ""} inputMode="numeric" maxLength={14} />
          </Field>
          <Field label="Kim tomonidan berilgan" className="sm:col-span-2">
            <Input name="passportIssued" defaultValue={c?.passportIssued ?? ""} />
          </Field>
          <Field label="Tug‘ilgan sana">
            <Input name="birthDate" type="date" defaultValue={c?.birthDate ? toInputDate(new Date(c.birthDate)) : ""} />
          </Field>
          <Field label="Manzil">
            <Input name="address" defaultValue={c?.address ?? ""} />
          </Field>
        </div>
      </FormDialog>
    </>
  );
}
