"use client";

import { type FormEvent } from "react";
import { toast } from "sonner";
import { LoadingBlock, PageHeader, Spinner } from "@/components/common";
import { Field, NativeSelect } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";
import { useApi, useApiMutation } from "@/lib/hooks";
import type { Company } from "@/lib/types";

function CompanySettings({ companyId }: { companyId: string }) {
  const { data: c, isLoading } = useApi<Company>(`/companies/${companyId}`);
  const save = useApiMutation((b: object) => api.patch(`/companies/${companyId}`, b), {
    invalidate: ["/companies"],
    success: "Sozlamalar saqlandi",
  });
  if (isLoading || !c) return <LoadingBlock rows={4} />;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    save.mutate({
      name: d.name,
      directorName: d.directorName || undefined,
      phone: d.phone || undefined,
      address: d.address || undefined,
      currency: d.currency,
      bookingDays: Number(d.bookingDays),
      telegramChatId: d.telegramChatId || undefined,
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Kompaniya</CardTitle>
        <CardDescription>Shartnomalarda va hisobotlarda ishlatiladigan rekvizitlar</CardDescription>
      </CardHeader>
      <CardContent>
        <form key={c.id} onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label="Nomi" className="sm:col-span-2">
            <Input name="name" defaultValue={c.name} required />
          </Field>
          <Field label="STIR">
            <Input value={c.inn ?? "—"} disabled />
          </Field>
          <Field label="Direktor">
            <Input name="directorName" defaultValue={c.directorName ?? ""} />
          </Field>
          <Field label="Telefon">
            <Input name="phone" defaultValue={c.phone ?? ""} />
          </Field>
          <Field label="Asosiy valyuta" hint="Yangi shartnomalar shu valyutada tuziladi">
            <NativeSelect name="currency" defaultValue={c.currency}>
              <option value="USD">USD</option>
              <option value="UZS">UZS</option>
            </NativeSelect>
          </Field>
          <Field label="Manzil" className="sm:col-span-2">
            <Input name="address" defaultValue={c.address ?? ""} />
          </Field>
          <Field label="Bron muddati (kun)" hint="Muddat tugagach bron avtomatik bekor qilinadi">
            <Input name="bookingDays" type="number" min={1} max={60} defaultValue={c.bookingDays} required />
          </Field>
          <Field label="Rahbar Telegram chat ID" hint="Har kuni 20:00 da kunlik svodka yuboriladi">
            <Input name="telegramChatId" defaultValue={c.telegramChatId ?? ""} />
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={save.isPending}>
              {save.isPending && <Spinner />} Saqlash
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function PasswordCard() {
  const change = useApiMutation((b: object) => api.post("/auth/change-password", b), {
    success: "Parol o‘zgartirildi. Boshqa qurilmalardagi sessiyalar yopildi.",
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (d.newPassword !== d.confirm) {
      toast.error("Yangi parollar mos kelmadi");
      return;
    }
    change.mutate({ oldPassword: d.oldPassword, newPassword: d.newPassword }, { onSuccess: () => form.reset() });
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Parolni o‘zgartirish</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-3">
          <Field label="Joriy parol">
            <Input name="oldPassword" type="password" required autoComplete="current-password" />
          </Field>
          <Field label="Yangi parol" hint="Kamida 8 belgi">
            <Input name="newPassword" type="password" required minLength={8} autoComplete="new-password" />
          </Field>
          <Field label="Yangi parolni takrorlang">
            <Input name="confirm" type="password" required minLength={8} autoComplete="new-password" />
          </Field>
          <Button type="submit" disabled={change.isPending} className="justify-self-start">
            {change.isPending && <Spinner />} O‘zgartirish
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function SettingsPage() {
  const { user, activeCompanyId } = useAuth();
  const companyId = user?.role === "SUPER_ADMIN" ? activeCompanyId : user?.role === "DIRECTOR" ? user.companyId : null;
  return (
    <>
      <PageHeader title="Sozlamalar" />
      <div className="grid max-w-5xl gap-4 lg:grid-cols-[1fr_360px]">
        {companyId ? <CompanySettings companyId={companyId} /> : <div className="hidden lg:block" />}
        <PasswordCard />
      </div>
    </>
  );
}
