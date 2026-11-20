"use client";

import { HardHat, LogOut, Menu, Moon, Sun, KeyRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState, type ReactNode } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { api } from "@/lib/api";
import { useAuth, useAuthReady } from "@/lib/auth-store";
import { ROLE_LABEL } from "@/lib/constants";
import { initials } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { canAccess, NAV, navFor } from "@/lib/nav";
import type { Company, Paged } from "@/lib/types";
import { cn } from "@/lib/utils";

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const role = useAuth((s) => s.user?.role);
  const groups = navFor(role);
  // Eng uzun mos keladigan yo'l faol hisoblanadi (/finance va /finance/debtors)
  const allHrefs = groups.flatMap((g) => g.items.map((i) => i.href));
  const active = allHrefs
    .filter((h) => pathname === h || pathname.startsWith(h + "/"))
    .sort((a, b) => b.length - a.length)[0];

  return (
    <nav className="flex flex-col gap-5 px-3 py-4">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="mb-1.5 px-2 text-[11px] font-semibold tracking-wider text-sidebar-foreground/50 uppercase">
            {g.label}
          </p>
          <ul className="grid gap-0.5">
            {g.items.map((item) => {
              const isActive = item.href === active;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors",
                      isActive
                        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                        : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                    )}
                  >
                    <item.icon className={cn("size-4 shrink-0", isActive && "text-sidebar-primary")} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex h-14 items-center gap-2.5 border-b border-sidebar-border px-5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
        <HardHat className="size-4" />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold text-sidebar-accent-foreground">Qurilish CRM</span>
        <span className="block text-[11px] text-sidebar-foreground/60">ERP tizimi</span>
      </span>
    </Link>
  );
}

/** SuperAdmin uchun: qaysi kompaniya bilan ishlash */
function CompanySwitcher() {
  const { activeCompanyId, setActiveCompany } = useAuth();
  const { data } = useApi<Paged<Company>>("/companies", { limit: 200 });
  return (
    <select
      aria-label="Kompaniyani tanlash"
      value={activeCompanyId ?? ""}
      onChange={(e) => setActiveCompany(e.target.value || null)}
      className="h-8 max-w-[220px] truncate rounded-lg border bg-card px-2 text-sm"
    >
      <option value="">Barcha kompaniyalar</option>
      {data?.items.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}

function UserMenu() {
  const router = useRouter();
  const { user, refreshToken, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  if (!user) return null;

  async function doLogout() {
    if (refreshToken) await api.post("/auth/logout", { refreshToken }).catch(() => undefined);
    logout();
    router.replace("/login");
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" className="h-9 gap-2 px-1.5">
            <Avatar className="size-7">
              <AvatarFallback className="bg-primary/10 text-xs text-primary">{initials(user.fullName)}</AvatarFallback>
            </Avatar>
            <span className="hidden text-left leading-tight md:block">
              <span className="block text-sm font-medium">{user.fullName}</span>
              <span className="block text-[11px] text-muted-foreground">{ROLE_LABEL[user.role]}</span>
            </span>
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{user.fullName}</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
          {theme === "dark" ? <Sun /> : <Moon />}
          {theme === "dark" ? "Yorug‘ rejim" : "Qorong‘i rejim"}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push("/settings")}>
          <KeyRound />
          Parolni o‘zgartirish
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={doLogout}>
          <LogOut />
          Chiqish
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  // Sahifa segmenti serverda ham chiziladi (instant navigatsiya qobig'i — skeletonlar),
  // sessiya esa gidratsiyadan keyin localStorage'dan tiklanadi.
  const ready = useAuthReady();
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuth((s) => s.user);
  const [mobileOpen, setMobileOpen] = useState(false);

  const allowed = (() => {
    const item = NAV.flatMap((g) => g.items)
      .filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
      .sort((a, b) => b.href.length - a.href.length)[0];
    return !ready || !item || canAccess(user?.role, item.roles);
  })();

  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  // Sessiya yo'q — login sahifasiga yo'naltirilmoqda
  if (ready && !user) return <FullscreenLoader />;

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-sidebar lg:flex">
        <Brand />
        <div className="flex-1 overflow-y-auto">
          <SidebarNav />
        </div>
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 bg-sidebar p-0 text-sidebar-foreground" showCloseButton={false}>
          <SheetTitle className="sr-only">Menyu</SheetTitle>
          <Brand />
          <SidebarNav onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur sm:px-6">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Menyuni ochish">
          <Menu />
        </Button>
        <div className="flex-1" />
        {user?.role === "SUPER_ADMIN" && <CompanySwitcher />}
        <UserMenu />
      </header>

      <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6">
        {allowed ? (
          children
        ) : (
          <div className="rounded-xl border p-10 text-center">
            <p className="font-medium">Bu bo‘limga kirish huquqingiz yo‘q</p>
            <p className="mt-1 text-sm text-muted-foreground">Administratorga murojaat qiling.</p>
          </div>
        )}
      </main>
    </div>
  );
}

export function FullscreenLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span className="size-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        Yuklanmoqda…
      </div>
    </div>
  );
}
