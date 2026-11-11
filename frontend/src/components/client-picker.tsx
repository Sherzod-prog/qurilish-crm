"use client";

import { UserPlus, X } from "lucide-react";
import { useState } from "react";
import { Field, NativeSelect } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useApi, useDebounced } from "@/lib/hooks";
import type { Client, Paged } from "@/lib/types";

export interface NewClient {
  fullName: string;
  phone: string;
  passportSeries?: string;
  pinfl?: string;
  address?: string;
}

export type ClientChoice = { id: string } | { new: NewClient } | null;

/** Mavjud mijozni qidirib tanlash yoki yangisini kiritish */
export function ClientPicker({ value, onChange }: { value: ClientChoice; onChange: (v: ClientChoice) => void }) {
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const { data } = useApi<Paged<Client>>(mode === "existing" ? "/clients" : null, { search: q, limit: 30 });
  const [draft, setDraft] = useState<NewClient>({ fullName: "", phone: "" });

  const setNew = (patch: Partial<NewClient>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    onChange(next.fullName && next.phone ? { new: next } : null);
  };

  if (mode === "new") {
    return (
      <div className="grid gap-3 rounded-lg border bg-muted/30 p-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Yangi mijoz</p>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => {
              setMode("existing");
              onChange(null);
            }}
          >
            <X /> Bekor
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="F.I.Sh">
            <Input value={draft.fullName} onChange={(e) => setNew({ fullName: e.target.value })} required />
          </Field>
          <Field label="Telefon">
            <Input value={draft.phone} onChange={(e) => setNew({ phone: e.target.value })} placeholder="+998901234567" required />
          </Field>
          <Field label="Pasport">
            <Input value={draft.passportSeries ?? ""} onChange={(e) => setNew({ passportSeries: e.target.value || undefined })} placeholder="AA1234567" />
          </Field>
          <Field label="JSHSHIR (PINFL)">
            <Input value={draft.pinfl ?? ""} onChange={(e) => setNew({ pinfl: e.target.value || undefined })} inputMode="numeric" maxLength={14} />
          </Field>
        </div>
        <Field label="Manzil">
          <Input value={draft.address ?? ""} onChange={(e) => setNew({ address: e.target.value || undefined })} />
        </Field>
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <div className="flex gap-2">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ism yoki telefon bo‘yicha qidirish" />
        <Button type="button" variant="outline" onClick={() => setMode("new")}>
          <UserPlus /> Yangi
        </Button>
      </div>
      <NativeSelect
        value={value && "id" in value ? value.id : ""}
        onChange={(e) => onChange(e.target.value ? { id: e.target.value } : null)}
        required
      >
        <option value="">— Mijozni tanlang ({data?.total ?? 0}) —</option>
        {data?.items.map((c) => (
          <option key={c.id} value={c.id}>
            {c.fullName} · {c.phone}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

/** Tanlovdan mijoz ID sini olish (kerak bo'lsa yangisini yaratadi) */
export async function resolveClientId(choice: ClientChoice): Promise<string> {
  if (!choice) throw new Error("Mijozni tanlang");
  if ("id" in choice) return choice.id;
  const c = await api.post<Client>("/clients", choice.new);
  return c.id;
}
