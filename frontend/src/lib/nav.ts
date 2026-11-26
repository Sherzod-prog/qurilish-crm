import {
  Building2,
  Calculator,
  ClipboardCheck,
  FileSignature,
  HardHat,
  History,
  LayoutDashboard,
  type LucideIcon,
  Settings,
  Kanban,
  UserRound,
  Users,
  Wallet,
  Warehouse,
  AlarmClock,
  Briefcase,
  CalendarClock,
} from "lucide-react";
import type { Role } from "./types";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** SUPER_ADMIN hamma joyga kiradi; bo'sh = hamma rol */
  roles?: Role[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const SALES: Role[] = ["DIRECTOR", "SALES_HEAD", "SALES_MANAGER"];
const FINANCE: Role[] = ["DIRECTOR", "CASHIER"];

/** TZ dagi menyular tuzilmasi: Operatsiyalar, Savdo, Moliya, Qurilish */
export const NAV: NavGroup[] = [
  {
    label: "Operatsiyalar",
    items: [
      { href: "/dashboard", label: "Boshqaruv paneli", icon: LayoutDashboard, roles: ["DIRECTOR", "SALES_HEAD", "CASHIER"] },
      { href: "/companies", label: "Kompaniyalar", icon: Briefcase, roles: ["SUPER_ADMIN"] },
      { href: "/users", label: "Xodimlar", icon: Users, roles: ["DIRECTOR"] },
      { href: "/audit", label: "Audit", icon: History, roles: ["DIRECTOR"] },
    ],
  },
  {
    label: "Savdo",
    items: [
      { href: "/projects", label: "Obyektlar · Shaxmatka", icon: Building2 },
      { href: "/leads", label: "Lidlar (Kanban)", icon: Kanban, roles: SALES },
      { href: "/clients", label: "Mijozlar", icon: UserRound, roles: [...SALES, "CASHIER"] },
      { href: "/bookings", label: "Bronlar", icon: AlarmClock, roles: SALES },
      { href: "/contracts", label: "Shartnomalar", icon: FileSignature, roles: [...SALES, "CASHIER"] },
    ],
  },
  {
    label: "Moliya",
    items: [
      { href: "/finance", label: "Kassa va tranzaksiyalar", icon: Wallet, roles: FINANCE },
      { href: "/finance/debtors", label: "Qarzdorlar va grafiklar", icon: CalendarClock, roles: FINANCE },
    ],
  },
  {
    label: "Qurilish",
    items: [
      { href: "/warehouse", label: "Ombor", icon: Warehouse, roles: ["DIRECTOR", "WAREHOUSE", "FOREMAN"] },
      { href: "/estimate", label: "Smeta", icon: Calculator, roles: ["DIRECTOR", "WAREHOUSE", "FOREMAN"] },
      { href: "/contractors", label: "Pudratchilar", icon: HardHat, roles: ["DIRECTOR", "WAREHOUSE", "FOREMAN", "CASHIER"] },
      { href: "/construction", label: "Forma-2 aktlari", icon: ClipboardCheck, roles: ["DIRECTOR", "WAREHOUSE", "FOREMAN", "CASHIER"] },
    ],
  },
  {
    label: "Tizim",
    items: [
      { href: "/settings", label: "Sozlamalar", icon: Settings },
    ],
  },
];

export const canAccess = (role: Role | undefined, roles?: Role[]) =>
  !!role && (role === "SUPER_ADMIN" || !roles || roles.length === 0 || roles.includes(role));

export function navFor(role: Role | undefined): NavGroup[] {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => canAccess(role, i.roles)) })).filter(
    (g) => g.items.length,
  );
}

export function homeFor(role: Role | undefined) {
  if (role === "SUPER_ADMIN") return "/dashboard";
  return navFor(role)[0]?.items[0]?.href ?? "/projects";
}
