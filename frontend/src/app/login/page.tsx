import type { Metadata } from "next";
import { Suspense } from "react";
import { FullscreenLoader } from "@/components/app-shell";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Kirish" };

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-sidebar lg:block">
        <div className="absolute inset-0 opacity-[0.07] bg-[linear-gradient(var(--sidebar-foreground)_1px,transparent_1px),linear-gradient(90deg,var(--sidebar-foreground)_1px,transparent_1px)] bg-size-[44px_44px]" />
        <div className="relative flex h-full flex-col justify-between p-12 text-sidebar-foreground">
          <p className="text-sm font-semibold tracking-wide text-sidebar-accent-foreground">QURILISH CRM · ERP</p>
          <div className="max-w-md">
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-sidebar-accent-foreground">
              Sotuv, kassa va qurilish — bitta platformada.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-sidebar-foreground/80">
              Interaktiv shaxmatka, lidlar voronkasi, rassrochka grafiklari, kassa va ombor — barcha
              kompaniyalaringiz uchun yagona tizim.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-2 text-xs">
              {[
                ["bg-status-free", "Bo‘sh"],
                ["bg-status-booked", "Bron"],
                ["bg-status-sold", "Sotilgan"],
              ].map(([c, l]) => (
                <div key={l} className="flex items-center gap-2 rounded-lg bg-sidebar-accent/60 px-3 py-2">
                  <span className={`size-2.5 rounded-full ${c}`} />
                  {l}
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-sidebar-foreground/50">Multi-kompaniya CRM/ERP tizimi</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <Suspense fallback={<FullscreenLoader />}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
