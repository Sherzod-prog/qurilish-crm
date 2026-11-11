"use client";

import { ArrowLeft, CalendarClock, FileSignature, Lock, Unlock, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ClientPicker, resolveClientId, type ClientChoice } from "@/components/client-picker";
import { KeyValue, LoadingBlock, Spinner } from "@/components/common";
import { Field } from "@/components/form";
import { ConfirmDialog } from "@/components/form-dialog";
import { InstallmentCalculator, type CalcParams } from "@/components/installment-calculator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { APARTMENT_STATUS, BOOKING_STATUS } from "@/lib/constants";
import { formatDate, formatDateTime, formatMoney, formatNumber, relativeDays } from "@/lib/format";
import { useApi, useApiMutation, useInvalidate, useRole } from "@/lib/hooks";
import { canAccess } from "@/lib/nav";
import type { ApartmentStatus, BookingStatus, Calculation, ChessApartment, Currency } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ApartmentDetail {
  id: string;
  number: string;
  entrance: number;
  rooms: number;
  area: string;
  pricePerM2: string;
  status: ApartmentStatus;
  project: { id: string; name: string };
  block: { id: string; name: string };
  floor: { number: number };
  bookings: { id: string; status: BookingStatus; clientId: string; expiresAt: string; createdAt: string; client: { fullName: string; phone: string } }[];
  contracts: { id: string; number: string; status: string; client: { fullName: string } }[];
}

type Mode = "view" | "book" | "contract";

export function ApartmentSheet({
  apartment,
  currency,
  onClose,
}: {
  apartment: ChessApartment | null;
  currency: Currency;
  onClose: () => void;
}) {
  return (
    <Sheet open={!!apartment} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        {apartment && <Body key={apartment.id} apt={apartment} currency={currency} onClose={onClose} />}
      </SheetContent>
    </Sheet>
  );
}

function Body({ apt, currency, onClose }: { apt: ChessApartment; currency: Currency; onClose: () => void }) {
  const router = useRouter();
  const role = useRole();
  const canSell = canAccess(role, ["DIRECTOR", "SALES_HEAD", "SALES_MANAGER"]);
  const [mode, setMode] = useState<Mode>("view");
  const { data: detail, isLoading } = useApi<ApartmentDetail>(`/apartments/${apt.id}`);
  const status = detail?.status ?? apt.status;
  const activeBooking = detail?.bookings.find((b) => b.status === "ACTIVE");
  const contract = detail?.contracts[0];

  // --- Bron ---
  const [client, setClient] = useState<ClientChoice>(null);
  const [expiresAt, setExpiresAt] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const invalidate = ["/projects", "/apartments", "/bookings", "/clients", "/contracts", "/dashboard"];
  const cancelBooking = useApiMutation((id: string) => api.patch(`/bookings/${id}/cancel`), {
    invalidate,
    success: "Bron bekor qilindi",
  });

  async function book() {
    setPending(true);
    try {
      const clientId = await resolveClientId(client);
      await api.post("/bookings", {
        apartmentId: apt.id,
        clientId,
        ...(expiresAt && { expiresAt: new Date(expiresAt + "T23:59:00").toISOString() }),
        ...(note && { note }),
      });
      toast.success(`№${apt.number} xonadon bron qilindi`);
      await invalidateAll();
      setMode("view");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setPending(false);
    }
  }

  // --- Shartnoma ---
  const [calc, setCalc] = useState<{ params: CalcParams; result: Calculation | null } | null>(null);
  async function createContract() {
    if (!calc?.result) return;
    setPending(true);
    try {
      const clientId = activeBooking ? activeBooking.clientId : await resolveClientId(client);
      const c = await api.post<{ id: string; number: string }>("/contracts", {
        apartmentId: apt.id,
        clientId,
        ...calc.params,
      });
      toast.success(`Shartnoma № ${c.number} tuzildi`);
      await invalidateAll();
      router.push(`/contracts/${c.id}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setPending(false);
    }
  }

  const invalidateQueries = useInvalidate();
  const invalidateAll = () => invalidateQueries(invalidate);

  const meta = APARTMENT_STATUS[status];

  return (
    <>
      <SheetHeader className="border-b">
        <div className="flex items-center gap-2">
          {mode !== "view" && (
            <Button size="icon-sm" variant="ghost" onClick={() => setMode("view")} aria-label="Orqaga">
              <ArrowLeft />
            </Button>
          )}
          <SheetTitle className="text-lg">Xonadon №{apt.number}</SheetTitle>
          <Badge variant="outline" className={cn("ml-1", meta.cls)}>
            {meta.label}
          </Badge>
        </div>
        <SheetDescription>
          {detail ? `${detail.project.name} · ${detail.block.name}-blok · ${detail.floor.number}-qavat · ${apt.entrance}-podyezd` : "…"}
        </SheetDescription>
      </SheetHeader>

      <div className="grid gap-5 p-4">
        {mode === "view" && (
          <>
            <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border bg-border">
              {[
                ["Xonalar", `${apt.rooms} xona`],
                ["Maydon", `${formatNumber(apt.area)} m²`],
                ["1 m²", formatMoney(apt.pricePerM2, currency)],
              ].map(([l, v]) => (
                <div key={l} className="bg-card px-3 py-2.5">
                  <p className="text-xs text-muted-foreground">{l}</p>
                  <p className="tabular text-sm font-semibold">{v}</p>
                </div>
              ))}
            </div>
            <div className="rounded-lg bg-primary/5 px-4 py-3">
              <p className="text-xs text-muted-foreground">Umumiy narx</p>
              <p className="tabular text-2xl font-semibold text-primary">{formatMoney(apt.totalPrice, currency)}</p>
            </div>

            {isLoading ? (
              <LoadingBlock rows={2} />
            ) : (
              <>
                {activeBooking && (
                  <div className="rounded-lg border border-status-booked/30 bg-status-booked-bg/50 p-4">
                    <p className="flex items-center gap-2 text-sm font-medium text-status-booked">
                      <Lock className="size-4" /> Bron qilingan
                    </p>
                    <div className="mt-2">
                      <KeyValue label="Mijoz">
                        {activeBooking.client.fullName}
                        <span className="block text-xs font-normal text-muted-foreground">{activeBooking.client.phone}</span>
                      </KeyValue>
                      <KeyValue label="Muddat">
                        {formatDateTime(activeBooking.expiresAt)}
                        <span className="block text-xs font-normal text-muted-foreground">{relativeDays(activeBooking.expiresAt)}</span>
                      </KeyValue>
                      {apt.booking && <KeyValue label="Menejer">{apt.booking.user.fullName}</KeyValue>}
                    </div>
                  </div>
                )}
                {contract && (
                  <div className="rounded-lg border p-4">
                    <p className="text-sm font-medium">Shartnoma № {contract.number}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{contract.client.fullName}</p>
                    <Button size="sm" variant="outline" className="mt-3" nativeButton={false} render={<Link href={`/contracts/${contract.id}`} />}>
                      <FileSignature /> Shartnomani ochish
                    </Button>
                  </div>
                )}
              </>
            )}

            {canSell && !isLoading && (
              <div className="grid gap-2 sm:grid-cols-2">
                {status === "FREE" && (
                  <>
                    <Button variant="outline" onClick={() => setMode("book")}>
                      <CalendarClock /> Bron qilish
                    </Button>
                    <Button onClick={() => setMode("contract")}>
                      <FileSignature /> Hisoblash va sotish
                    </Button>
                  </>
                )}
                {status === "BOOKED" && activeBooking && (
                  <>
                    <Button variant="outline" onClick={() => setCancelOpen(true)}>
                      <Unlock /> Bronni bekor qilish
                    </Button>
                    <Button onClick={() => setMode("contract")}>
                      <FileSignature /> Shartnoma tuzish
                    </Button>
                  </>
                )}
              </div>
            )}

            {detail && detail.bookings.length > 0 && (
              <div>
                <Separator className="mb-3" />
                <p className="mb-2 text-xs font-medium text-muted-foreground uppercase">Bronlar tarixi</p>
                <ul className="grid gap-1.5 text-sm">
                  {detail.bookings.map((b) => (
                    <li key={b.id} className="flex justify-between gap-2">
                      <span className="truncate">{b.client.fullName}</span>
                      <span className="shrink-0 text-muted-foreground">
                        {formatDate(b.createdAt)} · {BOOKING_STATUS[b.status]?.label ?? b.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        {mode === "book" && (
          <>
            <Field label="Mijoz">
              <ClientPicker value={client} onChange={setClient} />
            </Field>
            <Field label="Bron muddati" hint="Bo‘sh qoldirilsa — kompaniya sozlamasidagi kunlar soni">
              <Input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
            </Field>
            <Field label="Izoh">
              <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
            <Button onClick={book} disabled={!client || pending}>
              {pending && <Spinner />} Bron qilish
            </Button>
          </>
        )}

        {mode === "contract" && (
          <>
            <InstallmentCalculator
              apartmentId={apt.id}
              defaultPrice={apt.pricePerM2}
              onChange={(params, result) => setCalc({ params, result })}
            />
            <Separator />
            {activeBooking ? (
              <p className="flex items-center gap-2 text-sm">
                <UserRound className="size-4 text-muted-foreground" />
                Mijoz: <span className="font-medium">{activeBooking.client.fullName}</span>
                <span className="text-muted-foreground">(bron bo‘yicha)</span>
              </p>
            ) : (
              <Field label="Mijoz">
                <ClientPicker value={client} onChange={setClient} />
              </Field>
            )}
            <Button size="lg" onClick={createContract} disabled={pending || !calc?.result || (!activeBooking && !client)}>
              {pending && <Spinner />}
              <FileSignature /> Shartnoma tuzish
            </Button>
          </>
        )}
      </div>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Bronni bekor qilasizmi?"
        description="Xonadon yana “Bo‘sh” holatiga qaytadi."
        destructive
        confirmLabel="Bekor qilish"
        onConfirm={async () => {
          await cancelBooking.mutateAsync(activeBooking!.id);
          await invalidateAll();
          onClose();
        }}
      />
    </>
  );
}
