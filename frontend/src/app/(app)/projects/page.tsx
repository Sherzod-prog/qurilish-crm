"use client";

import { Building2, MapPin, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, StatusBadge } from "@/components/common";
import { Field, NativeSelect, clean } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { APARTMENT_STATUS, PROJECT_STATUS } from "@/lib/constants";
import { useApi, useApiMutation, useRole } from "@/lib/hooks";
import { canAccess } from "@/lib/nav";
import type { ApartmentStatus, Paged, Project } from "@/lib/types";

function StatusBar({ stats }: { stats: Partial<Record<ApartmentStatus, number>> }) {
  const order: ApartmentStatus[] = ["SOLD", "BOOKED", "FREE", "NOT_FOR_SALE"];
  const total = order.reduce((s, k) => s + (stats[k] ?? 0), 0);
  if (!total) return <p className="text-sm text-muted-foreground">Xonadonlar hali kiritilmagan</p>;
  return (
    <div>
      <div className="flex h-2 overflow-hidden rounded-full bg-muted">
        {order.map((k) =>
          stats[k] ? (
            <div key={k} className={APARTMENT_STATUS[k].dot} style={{ width: `${((stats[k] ?? 0) / total) * 100}%` }} />
          ) : null,
        )}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
        {(["FREE", "BOOKED", "SOLD"] as const).map((k) => (
          <div key={k}>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className={`size-2 rounded-full ${APARTMENT_STATUS[k].dot}`} />
              {APARTMENT_STATUS[k].label}
            </p>
            <p className="tabular font-semibold">{stats[k] ?? 0}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ProjectsPage() {
  const role = useRole();
  const canEdit = canAccess(role, ["DIRECTOR"]);
  const { data, error, isLoading, refetch } = useApi<Paged<Project>>("/projects", { limit: 100 });
  const [createOpen, setCreateOpen] = useState(false);
  const [blockFor, setBlockFor] = useState<Project | null>(null);
  const [layouts, setLayouts] = useState([
    { rooms: 2, area: "", pricePerM2: "", quantity: 4 },
  ]);

  const createProject = useApiMutation((b: object) => api.post("/projects", b), {
    invalidate: ["/projects"],
    success: "Loyiha yaratildi",
  });
  const createBlock = useApiMutation((b: object) => api.post<{ apartmentsCount: number }>("/blocks", b), {
    invalidate: ["/projects"],
    success: (r) => `Blok yaratildi: ${r.apartmentsCount} ta xonadon`,
  });

  return (
    <>
      <PageHeader
        title="Obyektlar"
        description="Turar-joy majmualari, bloklar va xonadonlar shaxmatkasi"
        actions={
          canEdit && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus /> Yangi loyiha
            </Button>
          )
        }
      />

      {error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : isLoading ? (
        <LoadingBlock rows={3} />
      ) : !data?.items.length ? (
        <EmptyState
          title="Loyihalar yo‘q"
          description="Birinchi turar-joy majmuasini qo‘shing, so‘ng unga bloklar va xonadonlarni kiriting."
          action={canEdit && <Button onClick={() => setCreateOpen(true)}>Loyiha qo‘shish</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.items.map((p) => (
            <Card key={p.id} className="transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="truncate text-base">
                      <Link href={`/projects/${p.id}`} className="hover:underline">
                        {p.name}
                      </Link>
                    </CardTitle>
                    {p.address && (
                      <p className="mt-1 flex items-center gap-1 truncate text-xs text-muted-foreground">
                        <MapPin className="size-3 shrink-0" /> {p.address}
                      </p>
                    )}
                  </div>
                  <StatusBadge tone={PROJECT_STATUS[p.status].tone}>{PROJECT_STATUS[p.status].label}</StatusBadge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <StatusBar stats={p.stats ?? {}} />
                <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                  <span>
                    {p._count?.blocks ?? 0} blok · {p._count?.apartments ?? 0} xonadon
                    {p.company && ` · ${p.company.name}`}
                  </span>
                  <div className="flex gap-1">
                    {canEdit && (
                      <Button size="sm" variant="ghost" onClick={() => setBlockFor(p)}>
                        <Plus /> Blok
                      </Button>
                    )}
                    <Button size="sm" variant="outline" nativeButton={false} render={<Link href={`/projects/${p.id}`} />}>
                      <Building2 /> Shaxmatka
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <FormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Yangi loyiha (JK)"
        onSubmit={(d) => createProject.mutateAsync(clean(d))}
      >
        <Field label="Nomi">
          <Input name="name" required minLength={2} placeholder="JK “Yangi Hayot”" />
        </Field>
        <Field label="Manzil">
          <Input name="address" placeholder="Toshkent sh., Yunusobod" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Holati">
            <NativeSelect name="status" defaultValue="IN_PROGRESS">
              {Object.entries(PROJECT_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Topshirish sanasi">
            <Input name="endDate" type="date" />
          </Field>
        </div>
        <Field label="Izoh">
          <Textarea name="description" rows={2} />
        </Field>
      </FormDialog>

      <FormDialog
        open={!!blockFor}
        onOpenChange={(o) => !o && setBlockFor(null)}
        title={`Yangi blok — ${blockFor?.name ?? ""}`}
        description="Qavatlar avtomatik yaratiladi. Xonadonlar sonini kiritsangiz, ular ham generatsiya qilinadi."
        wide
        onSubmit={(d) => {
          const validLayouts = layouts.filter((layout) => layout.area && layout.pricePerM2);
          const generate = validLayouts.length
            ? {
                perFloor: validLayouts.reduce((sum, layout) => sum + Number(layout.quantity), 0),
                startFloor: Number(d.startFloor || 1),
                rooms: Number(validLayouts[0].rooms),
                area: Number(validLayouts[0].area),
                pricePerM2: Number(validLayouts[0].pricePerM2),
                layouts: validLayouts.map((layout) => ({
                  rooms: Number(layout.rooms),
                  area: Number(layout.area),
                  pricePerM2: Number(layout.pricePerM2),
                  quantity: Number(layout.quantity),
                })),
              }
            : undefined;
          return createBlock.mutateAsync({
            projectId: blockFor!.id,
            name: d.name,
            floorsCount: Number(d.floorsCount),
            entrancesCount: Number(d.entrancesCount || 1),
            generate,
          });
        }}
      >
        <div className="grid grid-cols-3 gap-3">
          <Field label="Blok nomi">
            <Input name="name" required placeholder="A" />
          </Field>
          <Field label="Qavatlar soni">
            <Input name="floorsCount" type="number" min={1} max={100} required defaultValue={9} />
          </Field>
          <Field label="Podyezdlar">
            <Input name="entrancesCount" type="number" min={1} max={20} defaultValue={1} />
          </Field>
        </div>
        <div className="rounded-lg border bg-muted/40 p-3">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-medium">Bir qavatdagi uy o‘lchamlari (ixtiyoriy)</p>
            <Button type="button" size="sm" variant="outline" onClick={() => setLayouts((rows) => [...rows, { rooms: 2, area: "", pricePerM2: "", quantity: 1 }])}>
              <Plus /> Uy turi
            </Button>
          </div>
          <Field label="Boshlang‘ich qavat" className="mb-3 max-w-40">
            <Input name="startFloor" type="number" min={1} defaultValue={1} />
          </Field>
          <div className="grid gap-2">
            {layouts.map((layout, index) => (
              <div key={index} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[80px_1fr_1fr_80px_32px]">
                <Field label="Xona">
                  <Input type="number" min={1} value={layout.rooms} onChange={(e) => setLayouts((rows) => rows.map((r, i) => i === index ? { ...r, rooms: Number(e.target.value) } : r))} />
                </Field>
                <Field label="Maydon, m²">
                  <Input type="number" step="0.01" min={1} value={layout.area} onChange={(e) => setLayouts((rows) => rows.map((r, i) => i === index ? { ...r, area: e.target.value } : r))} placeholder="62.5" />
                </Field>
                <Field label="1 m² narxi">
                  <Input type="number" step="0.01" min={1} value={layout.pricePerM2} onChange={(e) => setLayouts((rows) => rows.map((r, i) => i === index ? { ...r, pricePerM2: e.target.value } : r))} placeholder="800" />
                </Field>
                <Field label="Soni">
                  <Input type="number" min={1} max={30} value={layout.quantity} onChange={(e) => setLayouts((rows) => rows.map((r, i) => i === index ? { ...r, quantity: Number(e.target.value) } : r))} />
                </Field>
                <Button type="button" size="icon-sm" variant="ghost" disabled={layouts.length === 1} onClick={() => setLayouts((rows) => rows.filter((_, i) => i !== index))} aria-label="Uy turini o‘chirish">
                  <Trash2 />
                </Button>
              </div>
            ))}
          </div>
        </div>
      </FormDialog>
    </>
  );
}
