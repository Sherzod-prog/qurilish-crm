"use client";

import { HardHat } from "lucide-react";
import { useRouter } from "next/navigation";
import { use, useEffect, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import { Spinner } from "@/components/common";
import { Field } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/api";
import { useAuth, type SessionUser } from "@/lib/auth-store";
import { homeFor } from "@/lib/nav";

export function LoginForm() {
  use(browser("Sessiya brauzer xotirasida"));
  const router = useRouter();
  const { user, setSession } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (user) router.replace(homeFor(user.role));
  }, [user, router]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    try {
      const res = await api.post<{ accessToken: string; refreshToken: string; user: SessionUser }>("/auth/login", {
        login: String(fd.get("login")).trim(),
        password: String(fd.get("password")),
      });
      setSession(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Kirishda xatolik");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="w-full max-w-sm">
      <div className="mb-8 flex items-center gap-3 lg:hidden">
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <HardHat className="size-5" />
        </span>
        <span className="font-semibold">Qurilish CRM</span>
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">Tizimga kirish</h1>
      <p className="mt-1 text-sm text-muted-foreground">Login va parolingizni kiriting.</p>

      <form onSubmit={submit} className="mt-8 grid gap-4">
        <Field label="Login" htmlFor="login">
          <Input id="login" name="login" autoComplete="username" required autoFocus className="h-10" />
        </Field>
        <Field label="Parol" htmlFor="password">
          <Input id="password" name="password" type="password" autoComplete="current-password" required minLength={6} className="h-10" />
        </Field>
        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="h-10" disabled={pending}>
          {pending && <Spinner />}
          Kirish
        </Button>
      </form>
    </div>
  );
}
