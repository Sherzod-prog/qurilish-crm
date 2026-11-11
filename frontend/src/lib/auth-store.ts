"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Role } from "./types";

export interface SessionUser {
  id: string;
  fullName: string;
  role: Role;
  companyId: string | null;
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: SessionUser | null;
  /** SuperAdmin tanlagan kompaniya (x-company-id) */
  activeCompanyId: string | null;
  setSession: (s: { accessToken: string; refreshToken: string; user: SessionUser }) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  setActiveCompany: (id: string | null) => void;
  logout: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      activeCompanyId: null,
      setSession: ({ accessToken, refreshToken, user }) =>
        set({ accessToken, refreshToken, user, activeCompanyId: null }),
      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      setActiveCompany: (activeCompanyId) => set({ activeCompanyId }),
      logout: () => set({ accessToken: null, refreshToken: null, user: null, activeCompanyId: null }),
    }),
    {
      name: "qurilish-auth",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
