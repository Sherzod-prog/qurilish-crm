"use client";

import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import {
  EmptyState,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  SearchInput,
  StatusBadge,
  TableCard,
} from "@/components/common";
import { Field, NativeSelect, clean } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";
import { ROLE_LABEL } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { useApi, useApiMutation, useDebounced } from "@/lib/hooks";
import type { Paged, Role, User } from "@/lib/types";

export default function UsersPage() {
  const me = useAuth((s) => s.user);
  const isSuper = me?.role === "SUPER_ADMIN";
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, error, isLoading, refetch } = useApi<Paged<User>>("/users", {
    search: q,
    role,
    page,
    limit: 20,
  });
  const [editing, setEditing] = useState<User | "new" | null>(null);
  const u = editing && editing !== "new" ? editing : null;
  const roles = (Object.keys(ROLE_LABEL) as Role[]).filter(
    (r) => isSuper || r !== "SUPER_ADMIN",
  );

  const save = useApiMutation(
    (d: Record<string, string>) => {
      const body = clean({
        fullName: d.fullName,
        phone: d.phone,
        role: d.role,
        password: d.password,
        telegramChatId: d.telegramChatId,
        ...(!u && { login: d.login }),
      });
      if (u)
        return api.patch(`/users/${u.id}`, {
          ...body,
          isActive: d.isActive === "on",
        });
      return api.post("/users", body);
    },
    { invalidate: ["/users"], success: "Xodim saqlandi" },
  );

  return (
    <>
      <PageHeader
        title="Xodimlar"
        description="Lavozimlar, parollar va tizimga kirish huquqlari"
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus /> Yangi xodim
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Ism, login yoki telefon"
        />
        <NativeSelect
          value={role}
          onChange={(e) => {
            setRole(e.target.value as Role);
            setPage(1);
          }}
          className="w-52"
          aria-label="Rol"
        >
          <option value="">Barcha rollar</option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </NativeSelect>
      </div>

      {error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : isLoading ? (
        <LoadingBlock />
      ) : !data?.items.length ? (
        <EmptyState title="Xodimlar topilmadi" />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>F.I.Sh</TableHead>
                  <TableHead>Login</TableHead>
                  <TableHead>Lavozim</TableHead>
                  <TableHead>Telefon</TableHead>
                  {isSuper && (
                    <TableHead className="hidden md:table-cell">
                      Kompaniya
                    </TableHead>
                  )}
                  <TableHead className="hidden lg:table-cell">
                    Oxirgi kirish
                  </TableHead>
                  <TableHead>Holat</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((x) => (
                  <TableRow key={x.id}>
                    <TableCell className="font-medium">{x.fullName}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {x.login}
                    </TableCell>
                    <TableCell>{ROLE_LABEL[x.role]}</TableCell>
                    <TableCell>{x.phone} ?? "-"</TableCell>
                    {isSuper && (
                      <TableCell className="hidden md:table-cell">
                        {x.company?.name ?? "—"}
                      </TableCell>
                    )}
                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                      {formatDateTime(x.lastLoginAt)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={x.isActive ? "success" : "muted"}>
                        {x.isActive ? "Faol" : "Bloklangan"}
                      </StatusBadge>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => setEditing(x)}
                        aria-label="Tahrirlash"
                      >
                        <Pencil />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
          <Pagination
            page={page}
            limit={20}
            total={data.total}
            onPage={setPage}
          />
        </>
      )}

      <FormDialog
        key={u?.id ?? "new"}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title={u ? "Xodimni tahrirlash" : "Yangi xodim"}
        description={
          isSuper && !u
            ? "Xodim yuqorida tanlangan kompaniyaga biriktiriladi."
            : undefined
        }
        onSubmit={(d) => save.mutateAsync(d)}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="F.I.Sh" className="sm:col-span-2">
            <Input
              name="fullName"
              defaultValue={u?.fullName}
              required
              minLength={2}
            />
          </Field>
          <Field label="Login">
            <Input
              name="login"
              defaultValue={u?.login}
              required={!u}
              disabled={!!u}
              minLength={3}
              autoComplete="off"
            />
          </Field>
          <Field
            label={u ? "Yangi parol (ixtiyoriy)" : "Parol"}
            hint="Kamida 8 belgi"
          >
            <Input
              name="password"
              type="password"
              required={!u}
              minLength={8}
              autoComplete="new-password"
            />
          </Field>
          <Field label="Lavozim (rol)">
            <NativeSelect name="role" defaultValue={u?.role ?? "SALES_MANAGER"}>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Telefon">
            <Input name="phone" defaultValue={u?.phone ?? ""} />
          </Field>
          <Field
            label="Telegram chat ID"
            hint="Bron ogohlantirishlari uchun"
            className="sm:col-span-2"
          >
            <Input
              name="telegramChatId"
              defaultValue={u?.telegramChatId ?? ""}
            />
          </Field>
        </div>
        {u && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={u.isActive}
              disabled={u.id === me?.id}
              className="size-4 accent-primary"
            />
            Faol (o‘chirilsa — tizimga kira olmaydi)
          </label>
        )}
      </FormDialog>
    </>
  );
}
