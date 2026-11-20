"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "./api";
import { useAuth, useAuthReady } from "./auth-store";

type Params = Record<string, string | number | boolean | undefined | null>;

/** GET so'rovi. Kalit: [path, params, kompaniya] — SuperAdmin kompaniyani almashtirsa qayta yuklanadi */
export function useApi<T>(path: string | null, params?: Params, opts?: { refetchInterval?: number }) {
  const company = useAuth((s) => s.activeCompanyId);
  // Sessiya tiklanmaguncha (server render, gidratsiya) so'rov yuborilmaydi
  const ready = useAuthReady();
  const query = useQuery<T>({
    queryKey: [path, params ?? {}, company],
    queryFn: () => api.get<T>(path!, params),
    enabled: !!path && ready,
    placeholderData: keepPreviousData,
    refetchInterval: opts?.refetchInterval,
  });
  // Tiklanish kutilayotganda "bo'sh" emas, "yuklanmoqda" holatini ko'rsatamiz (skeleton)
  return !ready && path ? { ...query, isLoading: true } : query;
}

/**
 * O'zgartiruvchi so'rov. Muvaffaqiyatdan so'ng berilgan yo'l prefikslari bo'yicha keshni yangilaydi
 * (masalan, ["/leads"] — barcha /leads... so'rovlari qayta yuklanadi).
 */
export function useApiMutation<TBody = unknown, TRes = unknown>(
  fn: (body: TBody) => Promise<TRes>,
  opts: { invalidate?: string[]; success?: string | ((r: TRes) => string); onSuccess?: (r: TRes) => void } = {},
) {
  const qc = useQueryClient();
  return useMutation<TRes, Error, TBody>({
    mutationFn: fn,
    onSuccess: async (res) => {
      if (opts.invalidate?.length) {
        await qc.invalidateQueries({
          predicate: (q) => {
            const k = (q.queryKey as QueryKey)[0];
            return typeof k === "string" && opts.invalidate!.some((p) => k.startsWith(p));
          },
        });
      }
      if (opts.success) toast.success(typeof opts.success === "function" ? opts.success(res) : opts.success);
      opts.onSuccess?.(res);
    },
    onError: (e) => toast.error(e.message),
  });
}

/** Berilgan yo'l prefikslari bo'yicha keshni yangilash */
export function useInvalidate() {
  const qc = useQueryClient();
  return (prefixes: string[]) =>
    qc.invalidateQueries({
      predicate: (q) => {
        const k = (q.queryKey as QueryKey)[0];
        return typeof k === "string" && prefixes.some((p) => k.startsWith(p));
      },
    });
}

export function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function useRole() {
  return useAuth((s) => s.user?.role);
}
