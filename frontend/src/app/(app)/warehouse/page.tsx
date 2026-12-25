"use client";

import { ArrowDownToLine, ArrowUpFromLine, Check, FileSpreadsheet, PackageCheck, Plus, X } from "lucide-react";
import { useState } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pagination, SearchInput, StatusBadge, TableCard } from "@/components/common";
import { Field, NativeSelect, clean } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { MOVEMENT_TYPE, REQUEST_STATUS } from "@/lib/constants";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { useApi, useApiMutation, useDebounced, useRole } from "@/lib/hooks";
import { canAccess } from "@/lib/nav";
import type { Material, MaterialRequest, MovementType, Paged, Project, StockMovement, Supplier, Warehouse } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ItemsEditor, toItems, type ItemRow } from "./items-editor";

const INV = ["/warehouse", "/finance"];

function useRefs() {
  const materials = useApi<Paged<Material>>("/warehouse/materials", { limit: 500 });
  const warehouses = useApi<Warehouse[]>("/warehouse/warehouses");
  const projects = useApi<Paged<Project>>("/projects", { limit: 100 });
  return { materials: materials.data?.items ?? [], warehouses: warehouses.data ?? [], projects: projects.data?.items ?? [] };
}

// ------------------------------------------------------------------ Qoldiqlar
function StockTab({ canMove, isDirector }: { canMove: boolean; isDirector: boolean }) {
  const { materials, warehouses, projects } = useRefs();
  const suppliers = useApi<Paged<Supplier>>(canMove ? "/warehouse/suppliers" : null, { limit: 200 });
  const [whId, setWhId] = useState("");
  const current = whId || warehouses[0]?.id || "";
  const stock = useApi<{ items: { materialId: string; quantity: string; material: Material }[] }>(current ? `/warehouse/warehouses/${current}/stock` : null);
  const [moveType, setMoveType] = useState<MovementType | null>(null);
  const [rows, setRows] = useState<ItemRow[]>([{ materialId: "", quantity: "" }]);
  const [whOpen, setWhOpen] = useState(false);
  const [matOpen, setMatOpen] = useState(false);
  const move = useApiMutation((b: object) => api.post("/warehouse/movements", b), { invalidate: INV, success: "Saqlandi" });
  const createWh = useApiMutation((b: object) => api.post("/warehouse/warehouses", b), { invalidate: INV, success: "Ombor qo‘shildi" });
  const createMat = useApiMutation((b: object) => api.post("/warehouse/materials", b), { invalidate: INV, success: "Material qo‘shildi" });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <NativeSelect value={current} onChange={(e) => setWhId(e.target.value)} className="w-64" aria-label="Ombor">
          {warehouses.length === 0 && <option value="">Omborlar yo‘q</option>}
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </NativeSelect>
        {canMove && (
          <>
            <Button variant="ghost" size="sm" onClick={() => setWhOpen(true)}>
              <Plus /> Ombor
            </Button>
            <div className="ml-auto flex gap-2">
              <Button variant="outline" onClick={() => { setRows([{ materialId: "", quantity: "" }]); setMoveType("OUT"); }} disabled={!current}>
                <ArrowUpFromLine /> Chiqim
              </Button>
              <Button onClick={() => { setRows([{ materialId: "", quantity: "", unitPrice: "" }]); setMoveType("IN"); }} disabled={!current}>
                <ArrowDownToLine /> Kirim
              </Button>
            </div>
          </>
        )}
      </div>
      {stock.error ? (
        <ErrorBlock error={stock.error} onRetry={stock.refetch} />
      ) : stock.isLoading ? (
        <LoadingBlock />
      ) : !stock.data?.items.length ? (
        <EmptyState title="Omborda materiallar yo‘q" description="Postavshikdan kirim qiling." />
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Material</TableHead>
                <TableHead className="text-right">Qoldiq</TableHead>
                <TableHead>Birlik</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stock.data.items.map((s) => (
                <TableRow key={s.materialId}>
                  <TableCell className="font-medium">{s.material.name}</TableCell>
                  <TableCell className={cn("tabular text-right font-semibold", Number(s.quantity) <= 0 && "text-destructive")}>{formatNumber(s.quantity, 3)}</TableCell>
                  <TableCell className="text-muted-foreground">{s.material.unit}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}

      <FormDialog
        key={moveType ?? "x"}
        open={!!moveType}
        onOpenChange={(o) => !o && setMoveType(null)}
        title={moveType === "IN" ? "Kirim (postavshikdan)" : "Chiqim (obyektga)"}
        wide
        onSubmit={(d) =>
          move.mutateAsync({
            warehouseId: current,
            type: moveType,
            items: toItems(rows, moveType === "IN"),
            ...clean({ supplierId: d.supplierId, currency: d.currency, projectId: d.projectId, note: d.note }),
            ...(d.overrideLimit === "on" && { overrideLimit: true }),
          })
        }
      >
        {moveType === "IN" ? (
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <Field label="Postavshik">
              <NativeSelect name="supplierId" required defaultValue="">
                <option value="">— Tanlang —</option>
                {suppliers.data?.items.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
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
        ) : (
          <Field label="Obyekt">
            <NativeSelect name="projectId" required defaultValue="">
              <option value="">— Tanlang —</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        )}
        <ItemsEditor rows={rows} onChange={setRows} materials={materials} withPrice={moveType === "IN"} onCreateMaterial={() => setMatOpen(true)} />
        <Field label="Izoh">
          <Input name="note" />
        </Field>
        {moveType === "OUT" && isDirector && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="overrideLimit" className="size-4 accent-primary" />
            Smeta limitidan oshishga ruxsat berish
          </label>
        )}
      </FormDialog>

      <FormDialog open={matOpen} onOpenChange={setMatOpen} title="Yangi material" onSubmit={(d) => createMat.mutateAsync(clean(d))}>
        <Field label="Nomi">
          <Input name="name" required minLength={2} placeholder="Sement M400" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="O‘lchov birligi">
            <Input name="unit" required placeholder="qop, tonna, m3…" />
          </Field>
          <Field label="Kod">
            <Input name="code" />
          </Field>
        </div>
      </FormDialog>

      <FormDialog open={whOpen} onOpenChange={setWhOpen} title="Yangi ombor" onSubmit={(d) => createWh.mutateAsync(clean(d))}>
        <Field label="Nomi">
          <Input name="name" required />
        </Field>
        <Field label="Obyekt (ixtiyoriy)">
          <NativeSelect name="projectId" defaultValue="">
            <option value="">— Markaziy ombor —</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </FormDialog>
    </>
  );
}

// ------------------------------------------------------------------ Harakatlar
function MovementsTab() {
  const [type, setType] = useState<MovementType | "">("");
  const [page, setPage] = useState(1);
  const { data, error, isLoading, refetch } = useApi<Paged<StockMovement>>("/warehouse/movements", { type, page, limit: 25 });
  return (
    <>
      <NativeSelect value={type} onChange={(e) => { setType(e.target.value as MovementType); setPage(1); }} className="mb-4 w-44" aria-label="Turi">
        <option value="">Barcha harakatlar</option>
        {Object.entries(MOVEMENT_TYPE).map(([k, v]) => (
          <option key={k} value={k}>
            {v.label}
          </option>
        ))}
      </NativeSelect>
      {error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : isLoading ? (
        <LoadingBlock />
      ) : !data?.items.length ? (
        <EmptyState title="Harakatlar yo‘q" />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sana</TableHead>
                  <TableHead>Turi</TableHead>
                  <TableHead>Material</TableHead>
                  <TableHead className="text-right">Miqdor</TableHead>
                  <TableHead className="hidden md:table-cell">Kimdan / kimga</TableHead>
                  <TableHead className="hidden text-right lg:table-cell">Summa</TableHead>
                  <TableHead className="hidden sm:table-cell">Xodim</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="tabular">{formatDate(m.date)}</TableCell>
                    <TableCell>
                      <StatusBadge tone={MOVEMENT_TYPE[m.type].tone}>{MOVEMENT_TYPE[m.type].label}</StatusBadge>
                    </TableCell>
                    <TableCell className="font-medium">{m.material.name}</TableCell>
                    <TableCell className="tabular text-right">
                      {formatNumber(m.quantity, 3)} {m.material.unit}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">{m.supplier?.name ?? m.project?.name ?? "—"}</TableCell>
                    <TableCell className="tabular hidden text-right lg:table-cell">
                      {m.unitPrice ? formatMoney(Number(m.unitPrice) * Number(m.quantity), m.currency) : "—"}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">{m.user.fullName}</TableCell>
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

// ------------------------------------------------------------------ Zayavkalar
function RequestsTab({ canReview }: { canReview: boolean }) {
  const { materials, warehouses, projects } = useRefs();
  const [status, setStatus] = useState("");
  const { data, error, isLoading, refetch } = useApi<Paged<MaterialRequest>>("/warehouse/requests", { status, limit: 50 });
  const [createOpen, setCreateOpen] = useState(false);
  const [rows, setRows] = useState<ItemRow[]>([{ materialId: "", quantity: "" }]);
  const [issue, setIssue] = useState<MaterialRequest | null>(null);
  const create = useApiMutation((b: object) => api.post("/warehouse/requests", b), { invalidate: INV, success: "Zayavka yuborildi" });
  const review = useApiMutation((b: { id: string; status: string }) => api.patch(`/warehouse/requests/${b.id}/review`, { status: b.status }), {
    invalidate: INV,
    success: "Zayavka ko‘rib chiqildi",
  });
  const issueM = useApiMutation((b: { id: string; warehouseId: string }) => api.post(`/warehouse/requests/${b.id}/issue`, { warehouseId: b.warehouseId }), {
    invalidate: INV,
    success: "Materiallar berildi",
  });

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} className="w-52" aria-label="Holat">
          <option value="">Barcha zayavkalar</option>
          {Object.entries(REQUEST_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </NativeSelect>
        <Button className="ml-auto" onClick={() => { setRows([{ materialId: "", quantity: "" }]); setCreateOpen(true); }}>
          <Plus /> Zayavka
        </Button>
      </div>
      {error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : isLoading ? (
        <LoadingBlock />
      ) : !data?.items.length ? (
        <EmptyState title="Zayavkalar yo‘q" />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.items.map((r) => (
            <div key={r.id} className="rounded-xl border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{r.project.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.createdBy.fullName} · {formatDate(r.createdAt)}
                  </p>
                </div>
                <StatusBadge tone={REQUEST_STATUS[r.status].tone}>{REQUEST_STATUS[r.status].label}</StatusBadge>
              </div>
              <ul className="mt-3 grid gap-1 text-sm">
                {r.items.map((i) => (
                  <li key={i.id} className="flex justify-between">
                    <span>{i.material.name}</span>
                    <span className="tabular text-muted-foreground">
                      {formatNumber(i.quantity, 3)} {i.material.unit}
                    </span>
                  </li>
                ))}
              </ul>
              {r.note && <p className="mt-2 text-xs whitespace-pre-line text-muted-foreground">{r.note}</p>}
              {canReview && r.status === "PENDING" && (
                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={() => review.mutate({ id: r.id, status: "APPROVED" })}>
                    <Check /> Tasdiqlash
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => review.mutate({ id: r.id, status: "REJECTED" })}>
                    <X /> Rad etish
                  </Button>
                </div>
              )}
              {canReview && r.status === "APPROVED" && (
                <Button size="sm" className="mt-3" onClick={() => setIssue(r)}>
                  <PackageCheck /> Ombordan berish
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <FormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Material zayavkasi"
        wide
        onSubmit={(d) => create.mutateAsync({ projectId: d.projectId, items: toItems(rows), ...(d.note && { note: d.note }) })}
      >
        <Field label="Obyekt">
          <NativeSelect name="projectId" required defaultValue="">
            <option value="">— Tanlang —</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <ItemsEditor rows={rows} onChange={setRows} materials={materials} />
        <Field label="Izoh">
          <Textarea name="note" rows={2} />
        </Field>
      </FormDialog>

      <FormDialog
        open={!!issue}
        onOpenChange={(o) => !o && setIssue(null)}
        title="Ombordan berish"
        description="Materiallar tanlangan ombordan obyektga chiqim qilinadi (smeta limiti tekshiriladi)."
        onSubmit={(d) => issueM.mutateAsync({ id: issue!.id, warehouseId: d.warehouseId })}
      >
        <Field label="Ombor">
          <NativeSelect name="warehouseId" required defaultValue={warehouses[0]?.id}>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </FormDialog>
    </>
  );
}

// ------------------------------------------------------------------ Ma'lumotnomalar
function DirectoryTab() {
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const materials = useApi<Paged<Material>>("/warehouse/materials", { search: q, limit: 200 });
  const [matOpen, setMatOpen] = useState(false);
  const createMat = useApiMutation((b: object) => api.post("/warehouse/materials", b), { invalidate: INV, success: "Material qo‘shildi" });

  return (
    <>
      <SearchInput value={search} onChange={setSearch} className="mb-4" />
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold">Materiallar</h3>
        <Button size="sm" variant="outline" onClick={() => setMatOpen(true)}>
          <Plus /> Material
        </Button>
      </div>
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nomi</TableHead>
              <TableHead>Birlik</TableHead>
              <TableHead className="text-right">Jami qoldiq</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {materials.data?.items.map((m) => (
              <TableRow key={m.id}>
                <TableCell className="font-medium">{m.name}</TableCell>
                <TableCell className="text-muted-foreground">{m.unit}</TableCell>
                <TableCell className="tabular text-right">{formatNumber(m.totalQuantity, 3)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>

      <FormDialog open={matOpen} onOpenChange={setMatOpen} title="Yangi material" onSubmit={(d) => createMat.mutateAsync(clean(d))}>
        <Field label="Nomi">
          <Input name="name" required minLength={2} placeholder="Sement M400" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="O‘lchov birligi">
            <Input name="unit" required placeholder="qop, tonna, m3…" />
          </Field>
          <Field label="Kod">
            <Input name="code" />
          </Field>
        </div>
      </FormDialog>
    </>
  );
}

function SuppliersTab() {
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const suppliers = useApi<Paged<Supplier>>("/warehouse/suppliers", { search: q, limit: 200 });
  const [supOpen, setSupOpen] = useState(false);
  const [recon, setRecon] = useState<Supplier | null>(null);
  const createSup = useApiMutation((b: object) => api.post("/warehouse/suppliers", b), { invalidate: INV, success: "Yetkazib beruvchi qo‘shildi" });

  return (
    <>
      <div className="mb-4 flex gap-2">
        <SearchInput value={search} onChange={setSearch} />
        <Button className="ml-auto" onClick={() => setSupOpen(true)}>
          <Plus /> Yetkazib beruvchi
        </Button>
      </div>
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nomi</TableHead>
              <TableHead>Telefon</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {suppliers.data?.items.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-medium">
                  {s.name}
                  {s.inn && <span className="block text-xs text-muted-foreground">STIR {s.inn}</span>}
                </TableCell>
                <TableCell className="tabular">{s.phone ?? "—"}</TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="ghost" onClick={() => setRecon(s)}>
                    <FileSpreadsheet /> Hisob
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
      <FormDialog open={supOpen} onOpenChange={setSupOpen} title="Yangi yetkazib beruvchi" onSubmit={(d) => createSup.mutateAsync(clean(d))}>
        <Field label="Nomi">
          <Input name="name" required minLength={2} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="STIR">
            <Input name="inn" />
          </Field>
          <Field label="Telefon">
            <Input name="phone" />
          </Field>
        </div>
        <Field label="Manzil">
          <Input name="address" />
        </Field>
      </FormDialog>
      <Reconciliation supplier={recon} onClose={() => setRecon(null)} />
    </>
  );
}

function Reconciliation({ supplier, onClose }: { supplier: Supplier | null; onClose: () => void }) {
  const { data, isLoading } = useApi<{
    lines: { date: string; kind: "DELIVERY" | "PAYMENT"; description: string; amount: string; currency: string | null }[];
    totals: Record<string, { delivered: string; paid: string; balance: string }>;
  }>(supplier ? `/warehouse/suppliers/${supplier.id}/reconciliation` : null);
  return (
    <Dialog open={!!supplier} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Akt-sverka · {supplier?.name}</DialogTitle>
        </DialogHeader>
        {isLoading || !data ? (
          <LoadingBlock rows={4} />
        ) : (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              {Object.entries(data.totals).map(([cur, t]) => (
                <div key={cur} className="rounded-lg border p-3 text-sm">
                  <p className="text-xs text-muted-foreground">{cur}</p>
                  <p>Yetkazildi: <span className="tabular font-medium">{formatMoney(t.delivered, cur)}</span></p>
                  <p>To‘langan: <span className="tabular font-medium">{formatMoney(t.paid, cur)}</span></p>
                  <p className={cn("font-semibold", Number(t.balance) > 0 ? "text-destructive" : "text-success")}>
                    {Number(t.balance) > 0 ? "Bizning qarz" : "Qarz yo‘q"}: <span className="tabular">{formatMoney(Math.abs(Number(t.balance)), cur)}</span>
                  </p>
                </div>
              ))}
              {Object.keys(data.totals).length === 0 && <p className="text-sm text-muted-foreground">Harakatlar yo‘q</p>}
            </div>
            {data.lines.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sana</TableHead>
                    <TableHead>Tavsif</TableHead>
                    <TableHead className="text-right">Yetkazildi</TableHead>
                    <TableHead className="text-right">To‘landi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.lines.map((l, i) => (
                    <TableRow key={i}>
                      <TableCell className="tabular">{formatDate(l.date)}</TableCell>
                      <TableCell className="max-w-64 truncate">{l.description}</TableCell>
                      <TableCell className="tabular text-right">{l.kind === "DELIVERY" ? formatMoney(l.amount, l.currency) : ""}</TableCell>
                      <TableCell className="tabular text-right">{l.kind === "PAYMENT" ? formatMoney(l.amount, l.currency) : ""}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function WarehousePage() {
  const role = useRole();
  const isStaff = canAccess(role, ["DIRECTOR", "WAREHOUSE"]);
  const isDirector = canAccess(role, ["DIRECTOR"]);
  // Rol sessiya tiklangach ma'lum bo'ladi — shuning uchun boshqariladigan Tabs
  const [tab, setTab] = useState<string | null>(null);
  const current = tab ?? (isStaff ? "stock" : "requests");
  return (
    <>
      <PageHeader title="Ombor" description="Materiallar qoldig‘i, kirim-chiqim, prorab zayavkalari, materiallar va postavshiklar" />
      <Tabs value={current} onValueChange={(v) => setTab(String(v))}>
        <TabsList className="mb-4 flex-wrap">
          <TabsTrigger value="stock">Qoldiqlar</TabsTrigger>
          {isStaff && <TabsTrigger value="movements">Kirim-chiqim tarixi</TabsTrigger>}
          <TabsTrigger value="requests">Zayavkalar</TabsTrigger>
          {isStaff && <TabsTrigger value="directory">Materiallar</TabsTrigger>}
          {isStaff && <TabsTrigger value="suppliers">Yetkazib beruvchilar</TabsTrigger>}
        </TabsList>
        <TabsContent value="stock">
          <StockTab canMove={isStaff} isDirector={isDirector} />
        </TabsContent>
        {isStaff && (
          <TabsContent value="movements">
            <MovementsTab />
          </TabsContent>
        )}
        <TabsContent value="requests">
          <RequestsTab canReview={isStaff} />
        </TabsContent>
        {isStaff && (
          <TabsContent value="directory">
            <DirectoryTab />
          </TabsContent>
        )}
        {isStaff && (
          <TabsContent value="suppliers">
            <SuppliersTab />
          </TabsContent>
        )}
      </Tabs>
    </>
  );
}
