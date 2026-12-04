import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";

// AuthShell reads the query string with useSearchParams, which needs a
// Suspense boundary.
export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <AuthShell mode="admin" />
    </Suspense>
  );
}
