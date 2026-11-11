"use client";

import {
  DndContext,
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarClock, Phone, Plus, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ErrorBlock, LoadingBlock, PageHeader, SearchInput } from "@/components/common";
import { Field, NativeSelect, clean } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { LEAD_SOURCE, LEAD_STATUS, LEAD_STATUSES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { useApi, useApiMutation, useDebounced, useInvalidate, useRole } from "@/lib/hooks";
import { canAccess } from "@/lib/nav";
import type { Lead, LeadStatus, Paged, Project, User } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LeadSheet } from "./lead-sheet";

type Columns = Record<LeadStatus, Lead[]>;

/** Kursor ostidagi ustun/kartochka; kursor bo'sh joyda bo'lsa — eng ko'p kesishgan element (klaviatura uchun ham) */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length ? hits : rectIntersection(args);
};

function LeadCard({ lead, overlay, onOpen }: { lead: Lead; overlay?: boolean; onOpen?: () => void }) {
  const overdue = lead.nextContactAt && new Date(lead.nextContactAt) < new Date();
  return (
    <div
      className={cn(
        "rounded-lg border bg-card p-3 text-sm shadow-xs transition-shadow",
        overlay ? "rotate-2 shadow-lg" : "hover:shadow-md",
      )}
      onClick={onOpen}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium leading-snug">{lead.fullName}</p>
        <Badge variant="secondary" className="shrink-0 text-[10px]">
          {LEAD_SOURCE[lead.source]}
        </Badge>
      </div>
      <p className="tabular mt-1 flex items-center gap-1 text-xs text-muted-foreground">
        <Phone className="size-3" /> {lead.phone}
      </p>
      {lead.lastComment && <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{lead.lastComment}</p>}
      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="truncate">{lead.assignedTo?.fullName ?? "Biriktirilmagan"}</span>
        {lead.nextContactAt && (
          <span className={cn("flex shrink-0 items-center gap-1", overdue && "font-medium text-destructive")}>
            <CalendarClock className="size-3" />
            {formatDate(lead.nextContactAt)}
          </span>
        )}
      </div>
    </div>
  );
}

function SortableLead({ lead, onOpen }: { lead: Lead; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: lead.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("cursor-grab touch-none active:cursor-grabbing", isDragging && "opacity-40")}
      {...attributes}
      {...listeners}
    >
      <LeadCard lead={lead} onOpen={onOpen} />
    </div>
  );
}

function Column({ status, leads, onOpen }: { status: LeadStatus; leads: Lead[]; onOpen: (l: Lead) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <div className="flex w-72 shrink-0 flex-col rounded-xl bg-muted/50">
      <div className="flex items-center gap-2 px-3 py-2.5">
        <span className={cn("size-2 rounded-full", LEAD_STATUS[status].dot)} />
        <h2 className="text-sm font-semibold">{LEAD_STATUS[status].label}</h2>
        <span className="tabular ml-auto rounded-full bg-background px-2 text-xs text-muted-foreground">{leads.length}</span>
      </div>
      <SortableContext items={leads.map((l) => l.id)} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={cn(
            "flex min-h-32 flex-1 flex-col gap-2 overflow-y-auto rounded-b-xl px-2 pb-2 transition-colors",
            isOver && "bg-primary/5",
          )}
        >
          {leads.map((l) => (
            <SortableLead key={l.id} lead={l} onOpen={() => onOpen(l)} />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

function parseCsv(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.split(/[;,\t]/).map((c) => c.trim().replace(/^"|"$/g, "")))
    .filter((cols) => cols[0] && cols[1] && /\d{7,}/.test(cols[1].replace(/\D/g, "")))
    .map(([fullName, phone, comment]) => ({
      fullName,
      phone: phone.replace(/[^\d+]/g, "").replace(/^(\d)/, "+$1"),
      ...(comment && { lastComment: comment }),
    }));
}

export default function LeadsPage() {
  const role = useRole();
  const isHead = canAccess(role, ["DIRECTOR", "SALES_HEAD"]);
  const [search, setSearch] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const q = useDebounced(search);
  const { data, error, isLoading, refetch } = useApi<{ status: LeadStatus; items: Lead[] }[]>("/leads/kanban", {
    search: q,
    assignedToId,
  });
  const { data: managers } = useApi<Paged<User>>(isHead ? "/users" : null, { limit: 100 });
  const { data: projects } = useApi<Paged<Project>>("/projects", { limit: 100 });
  const invalidate = useInvalidate();

  // Lokal (optimistik) holat; serverdan yangi ma'lumot kelganda qayta sinxronlanadi —
  // lekin sudrash davomida emas (aks holda fon yangilanishi sudrashni buzadi)
  const [activeId, setActiveId] = useState<string | null>(null);
  const [cols, setCols] = useState<Columns | null>(null);
  const [syncedFrom, setSyncedFrom] = useState(data);
  if (data && data !== syncedFrom && !activeId) {
    setSyncedFrom(data);
    setCols(Object.fromEntries(data.map((c) => [c.status, c.items])) as Columns);
  }

  const [origin, setOrigin] = useState<LeadStatus | null>(null);
  const [rejecting, setRejecting] = useState<{ id: string; position: number; from: LeadStatus } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [openLeadId, setOpenLeadId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const findCol = (id: string): LeadStatus | undefined =>
    cols ? (LEAD_STATUSES.includes(id as LeadStatus) ? (id as LeadStatus) : LEAD_STATUSES.find((s) => cols[s].some((l) => l.id === id))) : undefined;

  const activeLead = useMemo(() => (activeId && cols ? LEAD_STATUSES.flatMap((s) => cols[s]).find((l) => l.id === activeId) : null), [activeId, cols]);

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
    setOrigin(findCol(String(e.active.id)) ?? null);
  }

  function onDragOver(e: DragOverEvent) {
    if (!cols || !e.over) return;
    const from = findCol(String(e.active.id));
    const to = findCol(String(e.over.id));
    if (!from || !to || from === to) return;
    setCols((prev) => {
      if (!prev) return prev;
      const item = prev[from].find((l) => l.id === e.active.id)!;
      const overIndex = prev[to].findIndex((l) => l.id === e.over!.id);
      const idx = overIndex >= 0 ? overIndex : prev[to].length;
      const target = [...prev[to]];
      target.splice(idx, 0, { ...item, status: to });
      return { ...prev, [from]: prev[from].filter((l) => l.id !== item.id), [to]: target };
    });
  }

  async function onDragEnd(e: DragEndEvent) {
    const id = String(e.active.id);
    setActiveId(null);
    if (!cols || !e.over || !origin) return;
    const col = findCol(id);
    if (!col) return;
    let list = cols[col];
    const oldIndex = list.findIndex((l) => l.id === id);
    const overIndex = list.findIndex((l) => l.id === e.over!.id);
    if (overIndex >= 0 && overIndex !== oldIndex) {
      list = [...list];
      const [moved] = list.splice(oldIndex, 1);
      list.splice(overIndex, 0, moved);
      setCols({ ...cols, [col]: list });
    }
    const position = list.findIndex((l) => l.id === id);
    if (col === origin && position === oldIndex && overIndex < 0) return;
    if (col === "REJECTED" && origin !== "REJECTED") {
      setRejecting({ id, position, from: origin });
      return;
    }
    await move(id, col, position);
  }

  async function move(id: string, status: LeadStatus, position: number, rejectReason?: string) {
    try {
      await api.patch(`/leads/${id}/move`, { status, position, ...(rejectReason && { rejectReason }) });
      if (status === "SOLD") toast.success("Lid “Sotilgan” ustuniga o‘tkazildi");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      invalidate(["/leads", "/dashboard"]);
    }
  }

  const createLead = useApiMutation((b: object) => api.post("/leads", b), { invalidate: ["/leads"], success: "Lid qo‘shildi" });
  const importLeads = useApiMutation((b: object) => api.post<{ imported: number }>("/leads/import", b), {
    invalidate: ["/leads"],
    success: (r) => `${r.imported} ta lid import qilindi`,
  });

  return (
    <>
      <PageHeader
        title="Lidlar"
        description="Sotuv voronkasi — kartochkalarni ustunlar orasida sudrab o‘tkazing"
        actions={
          <>
            {isHead && (
              <Button variant="outline" onClick={() => setImportOpen(true)}>
                <Upload /> Import
              </Button>
            )}
            <Button onClick={() => setCreateOpen(true)}>
              <Plus /> Yangi lid
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Ism yoki telefon" />
        {isHead && (
          <NativeSelect value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)} className="w-56" aria-label="Menejer">
            <option value="">Barcha menejerlar</option>
            {managers?.items
              .filter((u) => ["SALES_MANAGER", "SALES_HEAD", "DIRECTOR"].includes(u.role))
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
          </NativeSelect>
        )}
      </div>

      {error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : isLoading || !cols ? (
        <LoadingBlock rows={6} />
      ) : (
        <DndContext sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
          <div className="-mx-4 flex h-[calc(100dvh-14rem)] min-h-96 gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
            {LEAD_STATUSES.map((s) => (
              <Column key={s} status={s} leads={cols[s]} onOpen={(l) => setOpenLeadId(l.id)} />
            ))}
          </div>
          <DragOverlay>{activeLead ? <LeadCard lead={activeLead} overlay /> : null}</DragOverlay>
        </DndContext>
      )}

      <FormDialog
        open={!!rejecting}
        onOpenChange={(o) => {
          if (!o) {
            setRejecting(null);
            invalidate(["/leads"]);
          }
        }}
        title="Rad etish sababi"
        submitLabel="Rad etish"
        onSubmit={async (d) => {
          await move(rejecting!.id, "REJECTED", rejecting!.position, d.reason);
          setRejecting(null);
        }}
      >
        <Field label="Sabab">
          <Textarea name="reason" required rows={3} placeholder="Masalan: narx qimmat, boshqa joydan oldi…" />
        </Field>
      </FormDialog>

      <FormDialog open={createOpen} onOpenChange={setCreateOpen} title="Yangi lid" onSubmit={(d) => createLead.mutateAsync(clean(d))}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="F.I.Sh">
            <Input name="fullName" required minLength={2} />
          </Field>
          <Field label="Telefon">
            <Input name="phone" required placeholder="+998901234567" />
          </Field>
          <Field label="Manba">
            <NativeSelect name="source" defaultValue="CALL">
              {Object.entries(LEAD_SOURCE).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Qiziqayotgan obyekt">
            <NativeSelect name="projectId" defaultValue="">
              <option value="">—</option>
              {projects?.items.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {isHead && (
            <Field label="Menejer">
              <NativeSelect name="assignedToId" defaultValue="">
                <option value="">— Biriktirilmagan —</option>
                {managers?.items
                  .filter((u) => u.isActive && ["SALES_MANAGER", "SALES_HEAD", "DIRECTOR"].includes(u.role))
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName}
                    </option>
                  ))}
              </NativeSelect>
            </Field>
          )}
          <Field label="Keyingi aloqa">
            <Input name="nextContactAt" type="date" />
          </Field>
        </div>
        <Field label="Izoh">
          <Textarea name="lastComment" rows={2} />
        </Field>
      </FormDialog>

      <FormDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Lidlarni import qilish"
        description="Excel faylni “CSV” formatida saqlang. Ustunlar: F.I.Sh; Telefon; Izoh (ixtiyoriy)."
        submitLabel="Import qilish"
        onSubmit={async (d, form) => {
          const file = (form.elements.namedItem("file") as HTMLInputElement).files?.[0];
          if (!file) throw new Error();
          const items = parseCsv(await file.text());
          if (!items.length) {
            toast.error("Faylda yaroqli qatorlar topilmadi");
            throw new Error();
          }
          return importLeads.mutateAsync({ items, autoAssign: d.autoAssign === "on" });
        }}
      >
        <Field label="CSV fayl">
          <Input name="file" type="file" accept=".csv,.txt" required />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="autoAssign" defaultChecked className="size-4 accent-primary" />
          Menejerlarga avtomatik taqsimlash (eng kam yuklanganiga)
        </label>
      </FormDialog>

      <LeadSheet leadId={openLeadId} onClose={() => setOpenLeadId(null)} managers={managers?.items ?? []} canAssign={isHead} />
    </>
  );
}
