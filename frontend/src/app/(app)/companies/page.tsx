"use client";

import { LogIn, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pagination, SearchInput, StatusBadge, TableCard } from "@/components/common";
import { Field, NativeSelect, clean } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";
import { formatDate } from "@/lib/format";
import { useApi, useApiMutation, useDebounced } from "@/lib/hooks";
import type { Company, Paged } from "@/lib/types";

const STATUS = {
  ACTIVE: { label: "Faol", tone: "success" },
  SUSPENDED: { label: "To‘xtatilgan", tone: "warning" },
  ARCHIVED: { label: "Arxiv", tone: "muted" },
} as const;

export default function CompaniesPage() {
  const router = useRouter();
  const setActiveCompany = useAuth((s) => s.setActiveCompany);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, error, isLoading, refetch } = useApi<Paged<Company>>("/companies", { search: q, page, limit: 20 });
  const [editing, setEditing] = useState<Company | "new" | null>(null);
  const c = editing && editing !== "new" ? editing : null;

  const save = useApiMutation(
    (d: Record<string, string>) => {
      const body: Record<string, unknown> = clean({
        name: d.name,
        inn: d.inn,
        directorName: d.directorName,
        phone: d.phone,
        address: d.address,
        currency: d.currency,
        status: c ? d.status : undefined,
      });
      if (!c && d.dirLogin) {
        body.director = { fullName: d.directorName || d.name, login: d.dirLogin, password: d.dirPassword };
      }
      return c ? api.patch(`/companies/${c.id}`, body) : api.post("/companies", body);
    },
    { invalidate: ["/companies", "/dashboard"], success: "Kompaniya saqlandi" },
  );

  return (
    <>
      <PageHeader
        title="Kompaniyalar"
        description="Xoldingdagi barcha MChJlar"
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus /> Yangi kompaniya
          </Button>
        }
      />
      <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Nomi yoki STIR" className="mb-4" />

      {error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : isLoading ? (
        <LoadingBlock />
      ) : !data?.items.length ? (
        <EmptyState title="Kompaniyalar yo‘q" />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nomi</TableHead>
                  <TableHead>STIR</TableHead>
                  <TableHead className="hidden md:table-cell">Direktor</TableHead>
                  <TableHead>Valyuta</TableHead>
                  <TableHead className="text-right">Xodimlar</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">Loyihalar</TableHead>
                  <TableHead>Holat</TableHead>
                  <TableHead className="hidden lg:table-cell">Qo‘shilgan</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((co) => (
                  <TableRow key={co.id}>
                    <TableCell className="font-medium">{co.name}</TableCell>
                    <TableCell className="tabular">{co.inn ?? "—"}</TableCell>
                    <TableCell className="hidden md:table-cell">{co.directorName ?? "—"}</TableCell>
                    <TableCell>{co.currency}</TableCell>
                    <TableCell className="tabular text-right">{co._count?.users ?? 0}</TableCell>
                    <TableCell className="tabular hidden text-right sm:table-cell">{co._count?.projects ?? 0}</TableCell>
                    <TableCell>
                      <StatusBadge tone={STATUS[co.status].tone}>{STATUS[co.status].label}</StatusBadge>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDate(co.createdAt)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Kompaniya bilan ishlash"
                          onClick={() => {
                            setActiveCompany(co.id);
                            router.push("/dashboard");
                          }}
                        >
                          <LogIn />
                        </Button>
                        <Button size="icon-sm" variant="ghost" onClick={() => setEditing(co)} aria-label="Tahrirlash">
                          <Pencil />
                        </Button>
                      </div>
                    </TableCell>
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
        title={c ? "Kompaniyani tahrirlash" : "Yangi kompaniya"}
        wide
        onSubmit={(d) => save.mutateAsync(d)}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nomi" className="sm:col-span-2">
            <Input name="name" defaultValue={c?.name} required minLength={2} />
          </Field>
          <Field label="STIR (9 raqam)">
            <Input name="inn" defaultValue={c?.inn ?? ""} pattern="\d{9}" inputMode="numeric" />
          </Field>
          <Field label="Direktor F.I.Sh">
            <Input name="directorName" defaultValue={c?.directorName ?? ""} />
          </Field>
          <Field label="Telefon">
            <Input name="phone" defaultValue={c?.phone ?? ""} />
          </Field>
          <Field label="Asosiy valyuta">
            <NativeSelect name="currency" defaultValue={c?.currency ?? "USD"}>
              <option value="USD">USD</option>
              <option value="UZS">UZS</option>
            </NativeSelect>
          </Field>
          <Field label="Manzil" className="sm:col-span-2">
            <Input name="address" defaultValue={c?.address ?? ""} />
          </Field>
          {c && (
            <Field label="Holat">
              <NativeSelect name="status" defaultValue={c.status}>
                {Object.entries(STATUS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
        </div>
        {!c && (
          <div className="rounded-lg border bg-muted/40 p-3">
            <p className="mb-3 text-sm font-medium">Direktor akkaunti (ixtiyoriy)</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Login">
                <Input name="dirLogin" minLength={3} autoComplete="off" />
              </Field>
              <Field label="Parol (kamida 8 belgi)">
                <Input name="dirPassword" type="password" minLength={8} autoComplete="new-password" />
              </Field>
            </div>
          </div>
        )}
      </FormDialog>
    </>
  );
}
