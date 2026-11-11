"use client";

import { Check, Phone, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { KeyValue, LoadingBlock, Spinner } from "@/components/common";
import { Field, NativeSelect } from "@/components/form";
import { ConfirmDialog } from "@/components/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { LEAD_SOURCE, LEAD_STATUS } from "@/lib/constants";
import { formatDate, formatDateTime, toInputDate } from "@/lib/format";
import { useApi, useApiMutation } from "@/lib/hooks";
import type { Lead, User } from "@/lib/types";
import { cn } from "@/lib/utils";

export function LeadSheet({
  leadId,
  onClose,
  managers,
  canAssign,
}: {
  leadId: string | null;
  onClose: () => void;
  managers: User[];
  canAssign: boolean;
}) {
  return (
    <Sheet open={!!leadId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        {leadId && <Body key={leadId} id={leadId} onClose={onClose} managers={managers} canAssign={canAssign} />}
      </SheetContent>
    </Sheet>
  );
}

function Body({ id, onClose, managers, canAssign }: { id: string; onClose: () => void; managers: User[]; canAssign: boolean }) {
  const { data: lead, isLoading } = useApi<Lead>(`/leads/${id}`);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const inv = ["/leads", "/dashboard"];
  const update = useApiMutation((b: object) => api.patch(`/leads/${id}`, b), { invalidate: inv, success: "Saqlandi" });
  const addTask = useApiMutation((b: object) => api.post(`/leads/${id}/tasks`, b), { invalidate: inv, success: "Vazifa qo‘shildi" });
  const doneTask = useApiMutation((taskId: string) => api.patch(`/leads/${id}/tasks/${taskId}`, { status: "DONE" }), { invalidate: inv });
  const remove = useApiMutation(() => api.delete(`/leads/${id}`), { invalidate: inv, success: "Lid o‘chirildi" });

  if (isLoading || !lead)
    return (
      <div className="p-4">
        <SheetTitle className="sr-only">Lid</SheetTitle>
        <LoadingBlock rows={6} />
      </div>
    );

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    update.mutate({
      fullName: d.fullName,
      phone: d.phone,
      ...(d.nextContactAt ? { nextContactAt: new Date(d.nextContactAt).toISOString() } : {}),
      ...(canAssign && d.assignedToId ? { assignedToId: d.assignedToId } : {}),
    });
  }

  function task(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    addTask.mutate(
      { note: d.note, ...(d.dueAt && { dueAt: new Date(d.dueAt).toISOString() }) },
      { onSuccess: () => form.reset() },
    );
  }

  return (
    <>
      <SheetHeader className="border-b">
        <SheetTitle className="text-lg">{lead.fullName}</SheetTitle>
        <SheetDescription className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", LEAD_STATUS[lead.status].dot)} />
            {LEAD_STATUS[lead.status].label}
          </span>
          <Badge variant="secondary">{LEAD_SOURCE[lead.source]}</Badge>
          <span>· {formatDate(lead.createdAt)}</span>
        </SheetDescription>
      </SheetHeader>

      <div className="grid gap-5 p-4">
        <a href={`tel:${lead.phone}`} className="flex items-center gap-2 text-sm font-medium text-primary hover:underline">
          <Phone className="size-4" /> {lead.phone}
        </a>

        {lead.rejectReason && (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">Rad etish sababi: {lead.rejectReason}</p>
        )}
        {lead.client && (
          <div className="rounded-lg border p-3">
            <KeyValue label="Mijoz">{lead.client.fullName}</KeyValue>
            {lead.apartment && <KeyValue label="Xonadon">№{lead.apartment.number}</KeyValue>}
          </div>
        )}

        <form onSubmit={save} className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="F.I.Sh">
              <Input name="fullName" defaultValue={lead.fullName} required />
            </Field>
            <Field label="Telefon">
              <Input name="phone" defaultValue={lead.phone} required />
            </Field>
            <Field label="Keyingi aloqa">
              <Input name="nextContactAt" type="date" defaultValue={lead.nextContactAt ? toInputDate(new Date(lead.nextContactAt)) : ""} />
            </Field>
            {canAssign ? (
              <Field label="Menejer">
                <NativeSelect name="assignedToId" defaultValue={lead.assignedTo?.id ?? ""}>
                  <option value="">— Biriktirilmagan —</option>
                  {managers
                    .filter((u) => u.isActive && ["SALES_MANAGER", "SALES_HEAD", "DIRECTOR"].includes(u.role))
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName}
                      </option>
                    ))}
                </NativeSelect>
              </Field>
            ) : (
              <Field label="Menejer">
                <Input value={lead.assignedTo?.fullName ?? "—"} disabled />
              </Field>
            )}
          </div>
          <Button type="submit" variant="outline" disabled={update.isPending} className="justify-self-start">
            {update.isPending && <Spinner />} Saqlash
          </Button>
        </form>

        <Separator />

        <div>
          <h3 className="mb-3 text-sm font-semibold">Suhbatlar va vazifalar</h3>
          <form onSubmit={task} className="grid gap-2">
            <Textarea name="note" required rows={2} placeholder="Suhbat natijasi yoki keyingi qadam…" />
            <div className="flex gap-2">
              <Input name="dueAt" type="date" className="w-44" aria-label="Muddat" />
              <Button type="submit" disabled={addTask.isPending}>
                {addTask.isPending && <Spinner />} Qo‘shish
              </Button>
            </div>
          </form>
          <ul className="mt-4 grid gap-2">
            {lead.tasks.length === 0 && <li className="text-sm text-muted-foreground">Hali yozuvlar yo‘q</li>}
            {lead.tasks.map((t) => (
              <li key={t.id} className={cn("flex gap-3 rounded-lg border p-3 text-sm", t.status === "DONE" && "opacity-60")}>
                <button
                  type="button"
                  disabled={t.status !== "OPEN"}
                  onClick={() => doneTask.mutate(t.id)}
                  aria-label="Bajarildi deb belgilash"
                  className={cn(
                    "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border",
                    t.status === "DONE" && "border-success bg-success text-white",
                  )}
                >
                  {t.status === "DONE" && <Check className="size-3" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={cn(t.status === "DONE" && "line-through")}>{t.note}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t.user?.fullName} · {formatDateTime(t.createdAt)}
                    {t.dueAt && ` · muddat: ${formatDate(t.dueAt)}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {canAssign && (
          <>
            <Separator />
            <Button variant="destructive" className="justify-self-start" onClick={() => setDeleteOpen(true)}>
              <Trash2 /> Lidni o‘chirish
            </Button>
          </>
        )}
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Lidni o‘chirasizmi?"
        description="Bu amalni qaytarib bo‘lmaydi."
        destructive
        confirmLabel="O‘chirish"
        onConfirm={async () => {
          await remove.mutateAsync(undefined);
          onClose();
        }}
      />
    </>
  );
}
