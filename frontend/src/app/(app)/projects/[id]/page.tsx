"use client";

import { ArrowLeft, Pencil, RefreshCw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ErrorBlock, LoadingBlock, PageHeader } from "@/components/common";
import { Field, NativeSelect } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { APARTMENT_STATUS } from "@/lib/constants";
import { formatMoney, formatNumber } from "@/lib/format";
import { api } from "@/lib/api";
import { useApi, useApiMutation } from "@/lib/hooks";
import type { ApartmentStatus, ChessApartment, Chessboard, Currency } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ApartmentSheet } from "./apartment-sheet";

type Block = Chessboard["blocks"][number];

function Cell({
  apt,
  dimmed,
  currency,
  onClick,
}: {
  apt: ChessApartment;
  dimmed: boolean;
  currency: Currency;
  onClick: () => void;
}) {
  const meta = APARTMENT_STATUS[apt.status];
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            onClick={onClick}
            className={cn(
              "flex h-14 w-16 shrink-0 flex-col items-center justify-center rounded-md border text-xs transition-all",
              "hover:-translate-y-px hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              meta.cls,
              dimmed && "opacity-20 hover:opacity-60",
            )}
          />
        }
      >
        <span className="text-sm font-semibold">{apt.number}</span>
        <span className="tabular text-[10px] opacity-80">
          {apt.rooms}x · {formatNumber(apt.area, 1)}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        №{apt.number} · {apt.rooms} xona · {formatNumber(apt.area)} m² · {formatMoney(apt.totalPrice, currency)}
        {apt.booking && ` · Bron: ${apt.booking.client.fullName}`}
      </TooltipContent>
    </Tooltip>
  );
}

function BlockGrid({
  block,
  currency,
  filter,
  onSelect,
  onEdit,
  onDelete,
}: {
  block: Block;
  currency: Currency;
  filter: { status: string; rooms: string };
  onSelect: (a: ChessApartment) => void;
  onEdit: (b: Block) => void;
  onDelete: (b: Block) => void;
}) {
  const entrances = useMemo(() => {
    const set = new Set<number>();
    block.floors.forEach((f) => f.apartments.forEach((a) => set.add(a.entrance)));
    return [...set].sort((a, b) => a - b);
  }, [block]);
  // Har bir podyezd uchun ustunlar soni (eng ko'p xonadonli qavat bo'yicha)
  const widths = entrances.map((e) => Math.max(1, ...block.floors.map((f) => f.apartments.filter((a) => a.entrance === e).length)));
  const counts = block.floors.flatMap((f) => f.apartments).reduce<Record<string, number>>((acc, a) => {
    acc[a.status] = (acc[a.status] ?? 0) + 1;
    return acc;
  }, {});

  const match = (a: ChessApartment) =>
    (!filter.status || a.status === filter.status) &&
    (!filter.rooms || (filter.rooms === "4" ? a.rooms >= 4 : a.rooms === Number(filter.rooms)));

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold">{block.name}-blok</h2>
          <Button type="button" size="icon-sm" variant="ghost" onClick={() => onEdit(block)} aria-label="Blokni tahrirlash">
            <Pencil />
          </Button>
          <Button type="button" size="icon-sm" variant="ghost" onClick={() => onDelete(block)} aria-label="Blokni o‘chirish">
            <Trash2 />
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {block.floorsCount} qavat · {entrances.length} podyezd ·{" "}
          <span className="text-status-free">{counts.FREE ?? 0} bo‘sh</span> ·{" "}
          <span className="text-status-booked">{counts.BOOKED ?? 0} bron</span> ·{" "}
          <span className="text-status-sold">{counts.SOLD ?? 0} sotilgan</span>
        </p>
      </div>
      <div className="overflow-x-auto p-4">
        <div className="inline-flex flex-col gap-1.5">
          <div className="flex gap-1.5 pl-12">
            {entrances.map((e, i) => (
              <div
                key={e}
                className="text-center text-[11px] font-medium text-muted-foreground"
                style={{ width: widths[i] * 64 + (widths[i] - 1) * 6 }}
              >
                {e}-podyezd
              </div>
            ))}
          </div>
          {block.floors.map((f) => (
            <div key={f.id} className="flex items-center gap-1.5">
              <div className="sticky left-0 z-10 w-10 shrink-0 bg-card pr-2 text-right text-xs text-muted-foreground tabular">
                {f.number}
              </div>
              {entrances.map((e, i) => {
                const apts = f.apartments
                  .filter((a) => a.entrance === e)
                  .sort((x, y) => x.number.localeCompare(y.number, undefined, { numeric: true }));
                return (
                  <div
                    key={e}
                    className="flex gap-1.5 border-l border-dashed pl-1.5 first:border-l-0 first:pl-0"
                  >
                    {apts.map((a) => (
                      <Cell key={a.id} apt={a} currency={currency} dimmed={!match(a)} onClick={() => onSelect(a)} />
                    ))}
                    {Array.from({ length: widths[i] - apts.length }).map((_, k) => (
                      <div key={k} className="h-14 w-16 shrink-0 rounded-md border border-dashed bg-muted/30" />
                    ))}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

export default function ChessboardPage() {
  const { id } = useParams<{ id: string }>();
  // Real vaqtga yaqin: boshqa menejer bron qilsa 10 soniyada sariq bo'lib ko'rinadi
  const { data, error, isLoading, refetch, isFetching } = useApi<Chessboard>(`/projects/${id}/chessboard`, undefined, {
    refetchInterval: 10_000,
  });
  const [blockId, setBlockId] = useState("");
  const [filter, setFilter] = useState({ status: "", rooms: "" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editBlock, setEditBlock] = useState<Block | null>(null);
  const updateBlock = useApiMutation((b: object) => api.patch(`/blocks/${editBlock?.id}`, b), {
    invalidate: [`/projects/${id}/chessboard`, "/projects"],
    success: "Blok yangilandi",
  });
  const deleteBlock = useApiMutation((b: { id: string }) => api.delete(`/blocks/${b.id}`), {
    invalidate: [`/projects/${id}/chessboard`, "/projects"],
    success: "Blok o‘chirildi",
  });

  const selected = useMemo(
    () =>
      data?.blocks.flatMap((b) => b.floors.flatMap((f) => f.apartments)).find((a) => a.id === selectedId) ?? null,
    [data, selectedId],
  );

  if (error) return <ErrorBlock error={error} onRetry={refetch} />;
  if (isLoading || !data) return <LoadingBlock rows={8} />;

  const currency = data.project.company.currency;
  const blocks = blockId ? data.blocks.filter((b) => b.id === blockId) : data.blocks;
  const total = Object.values(data.summary).reduce((s, n) => s + n, 0);

  return (
    <>
      <PageHeader
        title={data.project.name}
        description={`Shaxmatka · ${total} ta xonadon`}
        actions={
          <>
            <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/projects" />}>
              <ArrowLeft /> Obyektlar
            </Button>
            <Button variant="outline" size="icon-sm" onClick={() => refetch()} aria-label="Yangilash">
              <RefreshCw className={cn(isFetching && "animate-spin")} />
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(Object.keys(APARTMENT_STATUS) as ApartmentStatus[]).map((s) => {
          const active = filter.status === s;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setFilter((f) => ({ ...f, status: active ? "" : s }))}
              aria-pressed={active}
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-1 text-sm transition-colors",
                active ? APARTMENT_STATUS[s].cls : "bg-card hover:bg-muted",
              )}
            >
              <span className={cn("size-2.5 rounded-full", APARTMENT_STATUS[s].dot)} />
              {APARTMENT_STATUS[s].label}
              <span className="tabular font-semibold">{data.summary[s] ?? 0}</span>
            </button>
          );
        })}
        <div className="ml-auto flex gap-2">
          <NativeSelect value={filter.rooms} onChange={(e) => setFilter((f) => ({ ...f, rooms: e.target.value }))} className="w-36" aria-label="Xonalar soni">
            <option value="">Barcha xonalar</option>
            <option value="1">1 xonali</option>
            <option value="2">2 xonali</option>
            <option value="3">3 xonali</option>
            <option value="4">4+ xonali</option>
          </NativeSelect>
          {data.blocks.length > 1 && (
            <NativeSelect value={blockId} onChange={(e) => setBlockId(e.target.value)} className="w-36" aria-label="Blok">
              <option value="">Barcha bloklar</option>
              {data.blocks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}-blok
                </option>
              ))}
            </NativeSelect>
          )}
        </div>
      </div>

      {blocks.length === 0 ? (
        <p className="text-sm text-muted-foreground">Bu loyihada hali bloklar yo‘q. “Obyektlar” sahifasidan blok qo‘shing.</p>
      ) : (
        <div className="grid gap-4">
          {blocks.map((b) => (
            <BlockGrid
              key={b.id}
              block={b}
              currency={currency}
              filter={filter}
              onSelect={(a) => setSelectedId(a.id)}
              onEdit={(block) => setEditBlock(block)}
              onDelete={(block) => {
                if (window.confirm(`${block.name}-blokni o‘chirishni tasdiqlaysizmi?`)) {
                  deleteBlock.mutate({ id: block.id });
                }
              }}
            />
          ))}
        </div>
      )}

      <FormDialog
        open={!!editBlock}
        onOpenChange={(open) => !open && setEditBlock(null)}
        title={`${editBlock?.name ?? ""}-blokni tahrirlash`}
        onSubmit={(d) => updateBlock.mutateAsync({
          name: d.name,
          floorsCount: Number(d.floorsCount),
          entrancesCount: Number(d.entrancesCount),
        })}
      >
        <Field label="Blok nomi">
          <Input name="name" required defaultValue={editBlock?.name} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Qavatlar soni">
            <Input name="floorsCount" type="number" min={1} max={100} required defaultValue={editBlock?.floorsCount} />
          </Field>
          <Field label="Podyezdlar soni">
            <Input name="entrancesCount" type="number" min={1} max={20} required defaultValue={editBlock?.entrancesCount} />
          </Field>
        </div>
      </FormDialog>

      <ApartmentSheet apartment={selected} currency={currency} onClose={() => setSelectedId(null)} />
    </>
  );
}
