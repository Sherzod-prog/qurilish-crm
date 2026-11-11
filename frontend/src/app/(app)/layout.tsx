import { Suspense } from "react";
import { AppShell, FullscreenLoader } from "@/components/app-shell";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<FullscreenLoader />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
