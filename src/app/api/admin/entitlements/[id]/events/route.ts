/** GET /api/admin/entitlements/:id/events — event/audit history. */
import { type NextRequest, NextResponse } from "next/server";
import { handleApiRequest, getAcademyIdFromQuery } from "@/lib/api/handler";
import { listEntitlementEvents } from "@/lib/domain/entitlements";
import { idSchema } from "@/lib/validation/ids";


export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id: entitlementId } = await context.params;
  const uuidCheck = idSchema.safeParse(entitlementId);
  if (!uuidCheck.success) return NextResponse.json({ error: { code: "VALIDATION_FAILED", message: "Invalid entitlement ID" } }, { status: 422 });
  const academyId = getAcademyIdFromQuery(request);
  return handleApiRequest(request, { role: "admin", academyId }, async (principal) => {
    const events = await listEntitlementEvents(principal, academyId, entitlementId);
    return NextResponse.json({ events });
  });
}
