import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";

// AuthShell reads the query string with useSearchParams, which needs a
// Suspense boundary.
export default function CoachPage() {
  return (
    <Suspense fallback={null}>
      <AuthShell mode="coach" />
    </Suspense>
  );
}
