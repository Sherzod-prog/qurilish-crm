"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { FullscreenLoader } from "@/components/app-shell";
import { useAuth, useAuthReady } from "@/lib/auth-store";
import { homeFor } from "@/lib/nav";

export function HomeRedirect() {
  const ready = useAuthReady();
  const router = useRouter();
  const user = useAuth((s) => s.user);
  useEffect(() => {
    if (ready) router.replace(user ? homeFor(user.role) : "/login");
  }, [ready, user, router]);
  return <FullscreenLoader />;
}
