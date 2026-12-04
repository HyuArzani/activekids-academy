import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";

// The public view (?view=register, ?view=status, ?view=login) and an optional
// ?academyId are read on the client with useSearchParams, so the URL drives
// back, refresh, and deep links.
export default function DomainPage() {
  return (
    <Suspense fallback={null}>
      <AuthShell mode="public" />
    </Suspense>
  );
}
