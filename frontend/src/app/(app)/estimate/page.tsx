"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, TableCard } from "@/components/common";
import { Field, NativeSelect, clean } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { useApi, useApiMutation, useRole } from "@/lib/hooks";
import { canAccess } from "@/lib/nav";
import type { Material, Paged, Project } from "@/lib/types";
import { cn } from "@/lib/utils";

const INV = ["/warehouse", "/finance"];

interface EstimateReport {
  summary: {
    material: { id: string; name: string; unit: string };
    planned: string;
    plannedCost: string;
    used: string;
    remaining: string;
    usedPercent: number;
    exceeded: boolean;
  }[];
}

export default function EstimatePage() {
  const role = useRole();
  const isDirector = canAccess(role, ["DIRECTOR"]);
  const materials = useApi<Paged<Material>>(isDirector ? "/warehouse/materials" : null, { limit: 500 });
  const projects = useApi<Paged<Project>>("/projects", { limit: 100 });
  const projectList = projects.data?.items ?? [];
  const [projectId, setProjectId] = useState("");
  const current = projectId || projectList[0]?.id || "";
  const { data, error, isLoading, refetch } = useApi<EstimateReport>(current ? `/warehouse/estimates/project/${current}` : null);
  const [addOpen, setAddOpen] = useState(false);
  const [matOpen, setMatOpen] = useState(false);
  const add = useApiMutation((b: object) => api.post("/warehouse/estimates", b), { invalidate: INV, success: "Smetaga qo‘shildi" });
  const createMat = useApiMutation((b: object) => api.post("/warehouse/materials", b), { invalidate: INV, success: "Material qo‘shildi" });

  return (
    <>
      <PageHeader
        title="Smeta"
        description="Obyektlar bo‘yicha rejalashtirilgan materiallar, limitlar va sarf nazorati"
        actions={
          isDirector && (
            <Button onClick={() => setAddOpen(true)} disabled={!current}>
              <Plus /> Smeta qatori
            </Button>
          )
        }
      />
      <NativeSelect value={current} onChange={(e) => setProjectId(e.target.value)} className="mb-4 w-64" aria-label="Obyekt">
        {projectList.length === 0 && <option value="">Obyektlar yo‘q</option>}
        {projectList.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </NativeSelect>
      {error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : isLoading ? (
        <LoadingBlock />
      ) : !data?.summary.length ? (
        <EmptyState title="Smeta kiritilmagan" description="Obyekt uchun rejalashtirilgan materiallar va limitlarni qo‘shing." />
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Material</TableHead>
                <TableHead className="text-right">Reja</TableHead>
                <TableHead className="text-right">Sarflangan</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Qoldiq</TableHead>
                <TableHead className="w-48">Bajarilish</TableHead>
                <TableHead className="hidden text-right lg:table-cell">Reja summasi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.summary.map((s) => (
                <TableRow key={s.material.id} className={cn(s.exceeded && "bg-destructive/5")}>
                  <TableCell className="font-medium">{s.material.name}</TableCell>
                  <TableCell className="tabular text-right">
                    {formatNumber(s.planned, 3)} {s.material.unit}
                  </TableCell>
                  <TableCell className="tabular text-right">{formatNumber(s.used, 3)}</TableCell>
                  <TableCell className={cn("tabular hidden text-right sm:table-cell", Number(s.remaining) < 0 && "text-destructive")}>
                    {formatNumber(s.remaining, 3)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Progress value={Math.min(100, s.usedPercent)} className={cn("**:data-[slot=progress-track]:h-1.5 flex-1", s.usedPercent >= 90 && "**:data-[slot=progress-indicator]:bg-destructive")} aria-label="Sarf foizi" />
                      <span className="tabular w-12 text-right text-xs">{s.usedPercent}%</span>
                    </div>
                  </TableCell>
                  <TableCell className="tabular hidden text-right lg:table-cell">{formatNumber(s.plannedCost)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}

      <FormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Smeta qatori"
        onSubmit={(d) =>
          add.mutateAsync({
            projectId: current,
            materialId: d.materialId,
            quantity: Number(d.quantity),
            ...(d.unitPrice && { unitPrice: Number(d.unitPrice) }),
          })
        }
      >
        <div className="grid gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Material</span>
            <Button type="button" size="sm" variant="ghost" onClick={() => setMatOpen(true)}>
              <Plus /> Yangi material
            </Button>
          </div>
          <NativeSelect name="materialId" required defaultValue="">
            <option value="">— Tanlang —</option>
            {materials.data?.items.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.unit})
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Reja miqdori (limit)">
            <Input name="quantity" type="number" step="0.001" min={0.001} required />
          </Field>
          <Field label="Narx (birlik)">
            <Input name="unitPrice" type="number" step="0.01" min={0} />
          </Field>
        </div>
      </FormDialog>
      <FormDialog open={matOpen} onOpenChange={setMatOpen} title="Yangi material" onSubmit={(d) => createMat.mutateAsync(clean(d))}>
        <Field label="Nomi">
          <Input name="name" required minLength={2} />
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
