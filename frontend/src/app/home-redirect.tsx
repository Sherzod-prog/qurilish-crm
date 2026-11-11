"use client";

import { useRouter } from "next/navigation";
import { use, useEffect } from "react";
import { browser } from "react-dom";
import { FullscreenLoader } from "@/components/app-shell";
import { useAuth } from "@/lib/auth-store";
import { homeFor } from "@/lib/nav";

export function HomeRedirect() {
  use(browser("Sessiya brauzer xotirasida"));
  const router = useRouter();
  const user = useAuth((s) => s.user);
  useEffect(() => {
    router.replace(user ? homeFor(user.role) : "/login");
  }, [user, router]);
  return <FullscreenLoader />;
}
