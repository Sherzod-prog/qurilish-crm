import { Suspense } from "react";
import { FullscreenLoader } from "@/components/app-shell";
import { HomeRedirect } from "./home-redirect";

export default function Home() {
  return (
    <Suspense fallback={<FullscreenLoader />}>
      <HomeRedirect />
    </Suspense>
  );
}
