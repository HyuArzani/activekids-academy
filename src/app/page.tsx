import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";

export default function Home() {
  return (
    <Suspense fallback={null}>
      <AuthShell mode="public" />
    </Suspense>
  );
}
