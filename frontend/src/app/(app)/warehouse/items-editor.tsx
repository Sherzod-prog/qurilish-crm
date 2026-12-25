"use client";

import { Plus, Trash2 } from "lucide-react";
import { NativeSelect } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Material } from "@/lib/types";

export interface ItemRow {
  materialId: string;
  quantity: string;
  unitPrice?: string;
}

/** Bir nechta material qatorlarini kiritish (kirim/chiqim, zayavka) */
export function ItemsEditor({
  rows,
  onChange,
  materials,
  withPrice,
  onCreateMaterial,
}: {
  rows: ItemRow[];
  onChange: (rows: ItemRow[]) => void;
  materials: Material[];
  withPrice?: boolean;
  onCreateMaterial?: () => void;
}) {
  const set = (i: number, patch: Partial<ItemRow>) => onChange(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  return (
    <div className="grid gap-2">
      <div className={`grid gap-2 text-xs font-medium text-muted-foreground ${withPrice ? "grid-cols-[1fr_100px_100px_32px]" : "grid-cols-[1fr_120px_32px]"}`}>
        <span className="flex items-center gap-1">
          Material
          {onCreateMaterial && (
            <Button type="button" size="icon-sm" variant="ghost" onClick={onCreateMaterial} aria-label="Yangi material qo‘shish">
              <Plus />
            </Button>
          )}
        </span>
        <span>Miqdor</span>
        {withPrice && <span>Narx</span>}
        <span />
      </div>
      {rows.map((r, i) => {
        const unit = materials.find((m) => m.id === r.materialId)?.unit;
        return (
          <div key={i} className={`grid items-center gap-2 ${withPrice ? "grid-cols-[1fr_100px_100px_32px]" : "grid-cols-[1fr_120px_32px]"}`}>
            <NativeSelect value={r.materialId} onChange={(e) => set(i, { materialId: e.target.value })} required aria-label="Material">
              <option value="">— Tanlang —</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.unit})
                </option>
              ))}
            </NativeSelect>
            <Input type="number" step="0.001" min={0.001} value={r.quantity} onChange={(e) => set(i, { quantity: e.target.value })} required placeholder={unit} aria-label="Miqdor" />
            {withPrice && (
              <Input type="number" step="0.01" min={0} value={r.unitPrice ?? ""} onChange={(e) => set(i, { unitPrice: e.target.value })} aria-label="Narx" />
            )}
            <Button type="button" size="icon-sm" variant="ghost" disabled={rows.length === 1} onClick={() => onChange(rows.filter((_, k) => k !== i))} aria-label="Qatorni o‘chirish">
              <Trash2 />
            </Button>
          </div>
        );
      })}
      <Button type="button" size="sm" variant="ghost" className="justify-self-start" onClick={() => onChange([...rows, { materialId: "", quantity: "" }])}>
        <Plus /> Qator qo‘shish
      </Button>
    </div>
  );
}

export const toItems = (rows: ItemRow[], withPrice?: boolean) =>
  rows
    .filter((r) => r.materialId && Number(r.quantity))
    .map((r) => ({
      materialId: r.materialId,
      quantity: Number(r.quantity),
      ...(withPrice && r.unitPrice ? { unitPrice: Number(r.unitPrice) } : {}),
    }));
