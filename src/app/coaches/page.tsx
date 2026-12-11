import { Suspense } from "react";
import { CoachesPage } from "@/components/public/CoachesPage";

// CoachesPage reads ?academyId= with useSearchParams, which needs a Suspense boundary.
export default function PublicCoachesPage() {
  return (
    <Suspense fallback={null}>
      <CoachesPage />
    </Suspense>
  );
}
