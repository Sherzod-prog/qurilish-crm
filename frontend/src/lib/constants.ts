import type {
  AccountType,
  ApartmentStatus,
  BookingStatus,
  ContractStatus,
  LeadSource,
  LeadStatus,
  MovementType,
  ProjectStatus,
  RequestStatus,
  Role,
  ScheduleStatus,
  WorkActStatus,
} from "./types";

export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: "SuperAdmin",
  DIRECTOR: "Direktor",
  SALES_HEAD: "Sotuv boshlig‘i",
  SALES_MANAGER: "Sotuv menejeri",
  CASHIER: "Kassir / Buxgalter",
  WAREHOUSE: "Omborchi",
  FOREMAN: "Prorab",
};

export const APARTMENT_STATUS: Record<ApartmentStatus, { label: string; cls: string; dot: string }> = {
  FREE: { label: "Bo‘sh", cls: "bg-status-free-bg text-status-free border-status-free/30", dot: "bg-status-free" },
  BOOKED: { label: "Bron", cls: "bg-status-booked-bg text-status-booked border-status-booked/30", dot: "bg-status-booked" },
  SOLD: { label: "Sotilgan", cls: "bg-status-sold-bg text-status-sold border-status-sold/30", dot: "bg-status-sold" },
  NOT_FOR_SALE: { label: "Sotuvda emas", cls: "bg-status-off-bg text-status-off border-status-off/30", dot: "bg-status-off" },
};

export const LEAD_STATUS: Record<LeadStatus, { label: string; dot: string }> = {
  NEW: { label: "Yangi", dot: "bg-chart-1" },
  IN_PROGRESS: { label: "Jarayonda", dot: "bg-chart-5" },
  CALLBACK: { label: "Qayta qo‘ng‘iroq", dot: "bg-chart-3" },
  THINKING: { label: "O‘ylab ko‘radi", dot: "bg-muted-foreground" },
  SOLD: { label: "Sotilgan", dot: "bg-status-free" },
  REJECTED: { label: "Rad etilgan", dot: "bg-destructive" },
};
export const LEAD_STATUSES = Object.keys(LEAD_STATUS) as LeadStatus[];

export const LEAD_SOURCE: Record<LeadSource, string> = {
  MANUAL: "Qo‘lda",
  FACEBOOK: "Facebook",
  INSTAGRAM: "Instagram",
  TELEGRAM: "Telegram",
  WEBSITE: "Sayt",
  EXCEL: "Excel",
  CALL: "Qo‘ng‘iroq",
  OTHER: "Boshqa",
};

export const BOOKING_STATUS: Record<BookingStatus, { label: string; tone: Tone }> = {
  ACTIVE: { label: "Faol", tone: "warning" },
  CANCELLED: { label: "Bekor qilingan", tone: "muted" },
  EXPIRED: { label: "Muddati o‘tgan", tone: "danger" },
  CONVERTED: { label: "Shartnoma", tone: "success" },
};

export const CONTRACT_STATUS: Record<ContractStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: "Qoralama", tone: "muted" },
  ACTIVE: { label: "Faol", tone: "info" },
  COMPLETED: { label: "To‘langan", tone: "success" },
  CANCELLED: { label: "Bekor qilingan", tone: "danger" },
};

export const SCHEDULE_STATUS: Record<ScheduleStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "Kutilmoqda", tone: "muted" },
  PARTIAL: { label: "Qisman", tone: "warning" },
  PAID: { label: "To‘langan", tone: "success" },
  OVERDUE: { label: "Muddati o‘tgan", tone: "danger" },
};

export const ACCOUNT_TYPE: Record<AccountType, string> = {
  CASH: "Naqd kassa",
  BANK: "Bank",
  CARD: "Karta",
};

export const MOVEMENT_TYPE: Record<MovementType, { label: string; tone: Tone }> = {
  IN: { label: "Kirim", tone: "success" },
  OUT: { label: "Chiqim", tone: "danger" },
  ADJUSTMENT: { label: "Tuzatish", tone: "muted" },
};

export const REQUEST_STATUS: Record<RequestStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "Ko‘rib chiqilmoqda", tone: "warning" },
  APPROVED: { label: "Tasdiqlangan", tone: "info" },
  REJECTED: { label: "Rad etilgan", tone: "danger" },
  ISSUED: { label: "Berilgan", tone: "success" },
};

export const WORK_ACT_STATUS: Record<WorkActStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: "Qoralama", tone: "muted" },
  APPROVED: { label: "Tasdiqlangan", tone: "info" },
  PAID: { label: "To‘langan", tone: "success" },
};

export const PROJECT_STATUS: Record<ProjectStatus, { label: string; tone: Tone }> = {
  PLANNED: { label: "Rejada", tone: "muted" },
  IN_PROGRESS: { label: "Qurilmoqda", tone: "info" },
  COMPLETED: { label: "Topshirilgan", tone: "success" },
  SUSPENDED: { label: "To‘xtatilgan", tone: "danger" },
};

export type Tone = "success" | "warning" | "danger" | "info" | "muted";
