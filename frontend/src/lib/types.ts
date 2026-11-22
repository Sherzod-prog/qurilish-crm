// Backend (NestJS + Prisma) javob turlari. Decimal maydonlar string bo'lib keladi.

export type Role =
  | "SUPER_ADMIN"
  | "DIRECTOR"
  | "SALES_HEAD"
  | "SALES_MANAGER"
  | "CASHIER"
  | "WAREHOUSE"
  | "FOREMAN";
export type Currency = "USD" | "UZS";
export type ApartmentStatus = "FREE" | "BOOKED" | "SOLD" | "NOT_FOR_SALE";
export type LeadStatus = "NEW" | "IN_PROGRESS" | "CALLBACK" | "THINKING" | "SOLD" | "REJECTED";
export type LeadSource = "MANUAL" | "FACEBOOK" | "INSTAGRAM" | "TELEGRAM" | "WEBSITE" | "EXCEL" | "CALL" | "OTHER";
export type BookingStatus = "ACTIVE" | "CANCELLED" | "EXPIRED" | "CONVERTED";
export type ContractStatus = "DRAFT" | "ACTIVE" | "COMPLETED" | "CANCELLED";
export type ScheduleStatus = "PENDING" | "PARTIAL" | "PAID" | "OVERDUE";
export type AccountType = "CASH" | "BANK" | "CARD";
export type TransactionType = "INCOME" | "EXPENSE";
export type MovementType = "IN" | "OUT" | "ADJUSTMENT";
export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "ISSUED";
export type WorkActStatus = "DRAFT" | "APPROVED" | "PAID";
export type ProjectStatus = "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "SUSPENDED";
export type Dec = string;

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface Company {
  id: string;
  name: string;
  inn: string | null;
  directorName: string | null;
  phone: string | null;
  address: string | null;
  currency: Currency;
  status: "ACTIVE" | "SUSPENDED" | "ARCHIVED";
  bookingDays: number;
  telegramChatId: string | null;
  createdAt: string;
  _count?: { users: number; projects: number; contracts?: number };
}

export interface User {
  id: string;
  companyId: string | null;
  fullName: string;
  login: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  telegramChatId: string | null;
  lastLoginAt: string | null;
  company?: { id: string; name: string } | null;
}

export interface Project {
  id: string;
  companyId: string;
  name: string;
  address: string | null;
  description: string | null;
  status: ProjectStatus;
  company?: { id: string; name: string };
  blocks?: Block[];
  _count?: { blocks: number; apartments: number };
  stats?: Partial<Record<ApartmentStatus, number>>;
}

export interface Block {
  id: string;
  projectId: string;
  name: string;
  floorsCount: number;
  entrancesCount: number;
}

export interface ChessApartment {
  id: string;
  number: string;
  entrance: number;
  rooms: number;
  area: Dec;
  pricePerM2: Dec;
  status: ApartmentStatus;
  totalPrice: Dec;
  booking: {
    id: string;
    expiresAt: string;
    client: { fullName: string };
    user: { fullName: string };
  } | null;
}

export interface Chessboard {
  project: { id: string; name: string; company: { currency: Currency } };
  summary: Record<ApartmentStatus, number>;
  blocks: {
    id: string;
    name: string;
    floorsCount: number;
    entrancesCount: number;
    floors: { id: string; number: number; apartments: ChessApartment[] }[];
  }[];
}

export interface Client {
  id: string;
  fullName: string;
  phone: string;
  extraPhone: string | null;
  passportSeries: string | null;
  passportIssued: string | null;
  pinfl: string | null;
  birthDate: string | null;
  address: string | null;
  createdAt: string;
  _count?: { contracts: number };
}

export interface LeadTask {
  id: string;
  note: string;
  dueAt: string | null;
  status: "OPEN" | "DONE" | "CANCELLED";
  createdAt: string;
  user?: { fullName: string };
}

export interface Lead {
  id: string;
  fullName: string;
  phone: string;
  source: LeadSource;
  status: LeadStatus;
  position: number;
  lastComment: string | null;
  nextContactAt: string | null;
  rejectReason: string | null;
  createdAt: string;
  assignedTo: { id: string; fullName: string } | null;
  project: { id: string; name: string } | null;
  apartment: { id: string; number: string } | null;
  tasks: LeadTask[];
  client?: Client | null;
}

export interface Booking {
  id: string;
  expiresAt: string;
  status: BookingStatus;
  note: string | null;
  createdAt: string;
  apartment: { id: string; number: string; status: ApartmentStatus; block: { name: string }; project: { name: string } };
  client: { id: string; fullName: string; phone: string };
  user: { id: string; fullName: string };
}

export interface ScheduleRow {
  id?: string;
  index: number;
  dueDate: string;
  amount: Dec;
  paidAmount?: Dec;
  status?: ScheduleStatus;
}

export interface Calculation {
  currency: Currency;
  area: Dec;
  pricePerM2: Dec | number;
  basePrice: Dec;
  discount: Dec;
  totalAmount: Dec;
  downPayment: Dec;
  remaining: Dec;
  months: number;
  monthlyPayment: Dec;
  schedule: ScheduleRow[];
}

export interface Contract {
  id: string;
  number: string;
  signedAt: string;
  currency: Currency;
  area: Dec;
  pricePerM2: Dec;
  discount: Dec;
  totalAmount: Dec;
  downPayment: Dec;
  months: number;
  paidAmount: Dec;
  status: ContractStatus;
  note: string | null;
  apartmentId: string;
  client: { id: string; fullName: string; phone: string } & Partial<Client>;
  manager: { id: string; fullName: string };
  apartment: { id: string; number: string; rooms: number; block: { name: string }; project: { id: string; name: string } };
  schedule?: Required<ScheduleRow>[];
  transactions?: { id: string; date: string; amount: Dec; currency: Currency; contractAmount: Dec | null; account: { name: string } }[];
  debt?: Dec;
  overdue?: Dec;
}

export interface CashAccount {
  id: string;
  name: string;
  type: AccountType;
  currency: Currency;
  balance: Dec;
  isActive: boolean;
}

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  /** Xonadon sotuvi: kirimda mijoz va shartnoma majburiy */
  isContractPayment: boolean;
}

/** Dollar kursi (1 USD = rate so'm), sana bo'yicha */
export interface ExchangeRate {
  id: string;
  date: string;
  rate: Dec;
}

export interface RateOn {
  date: string;
  rate: ExchangeRate | null;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: Dec;
  currency: Currency;
  date: string;
  description: string | null;
  isCancelled: boolean;
  exchangeRate: Dec | null;
  contractAmount: Dec | null;
  account: { id: string; name: string; type: AccountType };
  category: { id: string; name: string } | null;
  project: { id: string; name: string } | null;
  contract: { id: string; number: string; client: { fullName: string } } | null;
  supplier: { id: string; name: string } | null;
  contractor: { id: string; name: string } | null;
  createdBy: { id: string; fullName: string };
}

export interface Debtor {
  contract: {
    id: string;
    number: string;
    currency: Currency;
    totalAmount: Dec;
    paidAmount: Dec;
    client: { id: string; fullName: string; phone: string };
    manager: { fullName: string };
    apartment: { number: string; block: { name: string }; project: { name: string } };
  };
  overdueAmount: Dec;
  overdueCount: number;
  oldestDueDate: string;
  daysOverdue: number;
}

export interface Material {
  id: string;
  name: string;
  unit: string;
  code: string | null;
  totalQuantity?: Dec;
}

export interface Supplier {
  id: string;
  name: string;
  inn: string | null;
  phone: string | null;
  address: string | null;
}

export interface Warehouse {
  id: string;
  name: string;
  projectId: string | null;
  project: { id: string; name: string } | null;
}

export interface StockMovement {
  id: string;
  type: MovementType;
  quantity: Dec;
  unitPrice: Dec | null;
  currency: Currency | null;
  date: string;
  note: string | null;
  material: { name: string; unit: string };
  warehouse: { name: string };
  supplier: { name: string } | null;
  project: { name: string } | null;
  user: { fullName: string };
}

export interface MaterialRequest {
  id: string;
  status: RequestStatus;
  note: string | null;
  createdAt: string;
  project: { name: string };
  createdBy: { fullName: string };
  approvedBy: { fullName: string } | null;
  items: { id: string; materialId: string; quantity: Dec; material: { name: string; unit: string } }[];
}

export interface Contractor {
  id: string;
  name: string;
  phone: string | null;
  inn: string | null;
  isBrigade: boolean;
}

export interface WorkAct {
  id: string;
  title: string;
  unit: string;
  volume: Dec;
  unitPrice: Dec;
  amount: Dec;
  currency: Currency;
  status: WorkActStatus;
  date: string;
  contractor: { name: string };
  project: { name: string };
  contractorId: string;
}

export interface AuditLog {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  method: string | null;
  path: string | null;
  payload: unknown;
  ip: string | null;
  createdAt: string;
  user: { fullName: string; role: Role } | null;
}

export interface MoneyRow {
  type?: TransactionType;
  currency: Currency;
  amount: Dec | null;
}
