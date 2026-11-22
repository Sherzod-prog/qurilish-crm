"use client";

import { FileSignature } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Field, NativeSelect } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatMoney, toInputDate } from "@/lib/format";
import { useApi, useDebounced } from "@/lib/hooks";
import { UsdRateNote } from "./rates";
import type { CashAccount, Category, Client, Contract, Contractor, Paged, Project, Supplier, TransactionType } from "@/lib/types";

/** Mijozni qidirib tanlash, so'ng uning faol shartnomasini tanlash */
function ContractPicker({ value, onChange }: { value: Contract | null; onChange: (c: Contract | null) => void }) {
  const [search, setSearch] = useState("");
  const [clientId, setClientId] = useState("");
  const q = useDebounced(search);
  const clients = useApi<Paged<Client>>("/clients", { search: q, limit: 30 });
  const contracts = useApi<Paged<Contract>>(clientId ? "/contracts" : null, { clientId, status: "ACTIVE", limit: 50 });
  const list = contracts.data?.items ?? [];

  return (
    <div className="grid gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
      <p className="text-xs text-muted-foreground">
        Xonadon sotuvi bo‘yicha kirim mijozning shartnomasiga yoziladi va to‘lov grafigiga avtomatik taqsimlanadi.
      </p>
      <Field label="Mijoz">
        <div className="grid gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ism, telefon yoki pasport bo‘yicha qidirish"
            aria-label="Mijozni qidirish"
          />
          <NativeSelect
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value);
              onChange(null);
            }}
            required
            aria-label="Mijoz"
          >
            <option value="">— Mijozni tanlang ({clients.data?.total ?? 0}) —</option>
            {clients.data?.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName} · {c.phone}
              </option>
            ))}
          </NativeSelect>
        </div>
      </Field>

      {clientId && (
        <Field
          label="Shartnoma"
          error={!contracts.isLoading && list.length === 0 ? "Bu mijozda faol (to‘lanmagan) shartnoma yo‘q" : undefined}
        >
          <NativeSelect
            value={value?.id ?? ""}
            onChange={(e) => onChange(list.find((c) => c.id === e.target.value) ?? null)}
            required
            disabled={list.length === 0}
          >
            <option value="">— Shartnomani tanlang —</option>
            {list.map((c) => (
              <option key={c.id} value={c.id}>
                № {c.number} · {c.apartment.project.name}, {c.apartment.block.name}-blok №{c.apartment.number}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}

      {value && (
        <div className="grid grid-cols-3 gap-2 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Shartnoma summasi</p>
            <p className="tabular font-medium">{formatMoney(value.totalAmount, value.currency)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">To‘langan</p>
            <p className="tabular font-medium">{formatMoney(value.paidAmount, value.currency)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Qoldiq</p>
            <p className="tabular font-semibold text-primary">
              {formatMoney(Number(value.totalAmount) - Number(value.paidAmount), value.currency)}
            </p>
          </div>
          <Link href={`/contracts/${value.id}`} target="_blank" className="col-span-3 flex items-center gap-1 text-xs text-primary hover:underline">
            <FileSignature className="size-3" /> To‘lov grafigini ochish
          </Link>
        </div>
      )}
    </div>
  );
}

export function TransactionDialog({
  type,
  onClose,
  onSubmit,
  accounts,
  categories,
  projects,
  suppliers,
  contractors,
}: {
  type: TransactionType;
  onClose: () => void;
  onSubmit: (body: Record<string, unknown>) => Promise<unknown>;
  accounts: CashAccount[];
  categories: Category[];
  projects: Project[];
  suppliers: Supplier[];
  contractors: Contractor[];
}) {
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [contract, setContract] = useState<Contract | null>(null);
  const [date, setDate] = useState(toInputDate());
  const [amount, setAmount] = useState("");

  const category = categories.find((c) => c.id === categoryId);
  const isSale = type === "INCOME" && !!category?.isContractPayment;
  // Xonadon sotuvi faqat so'mda: dollar schetlari ko'rsatilmaydi
  const usable = accounts.filter((a) => a.isActive && (!isSale || a.currency === "UZS"));
  const account = usable.find((a) => a.id === accountId);

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={type === "INCOME" ? "Kirim" : "Chiqim"}
      wide={isSale}
      onSubmit={(d) => {
        if (isSale && !contract) throw new Error("Shartnoma tanlanmagan");
        return onSubmit({
          accountId,
          type,
          amount: Number(amount),
          ...(categoryId && { categoryId }),
          ...(isSale && contract ? { contractId: contract.id } : d.projectId ? { projectId: d.projectId } : {}),
          ...(d.supplierId && { supplierId: d.supplierId }),
          ...(d.contractorId && { contractorId: d.contractorId }),
          ...(d.description && { description: d.description }),
          ...(date && { date: new Date(date).toISOString() }),
        });
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Schet">
          <NativeSelect required value={account?.id ?? ""} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">— Tanlang —</option>
            {usable.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} — {formatMoney(a.balance, a.currency)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Modda">
          <NativeSelect
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setContract(null);
            }}
          >
            <option value="">—</option>
            {categories
              .filter((c) => c.type === type)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.isContractPayment ? " (mijoz bo‘yicha)" : ""}
                </option>
              ))}
          </NativeSelect>
        </Field>
      </div>

      {isSale && (
        <>
          <p className="-mt-1 text-xs text-muted-foreground">Xonadon sotuvi faqat so‘mda qabul qilinadi — faqat so‘m schetlari ko‘rsatilgan.</p>
          <ContractPicker value={contract} onChange={setContract} />
        </>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label={`Summa${account ? `, ${account.currency}` : ""}`}>
          <Input name="amount" type="number" step="0.01" min={0.01} required value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Sana">
          <Input name="date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {account?.currency === "USD" && (
          <div className="col-span-2">
            <UsdRateNote date={date} amount={Number(amount) || undefined} />
          </div>
        )}
        {!isSale && (
          <Field label="Obyekt">
            <NativeSelect name="projectId" defaultValue="">
              <option value="">—</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        )}
        {type === "EXPENSE" && (
          <>
            <Field label="Postavshik">
              <NativeSelect name="supplierId" defaultValue="">
                <option value="">—</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Pudratchi">
              <NativeSelect name="contractorId" defaultValue="">
                <option value="">—</option>
                {contractors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </>
        )}
      </div>
      <Field label="Izoh">
        <Textarea name="description" rows={2} />
      </Field>
    </FormDialog>
  );
}
