/** POST /api/parent/children/:studentId/entitlements/:entitlementId/makeup
 *  Stage 9: Parent makeup assignment (idempotent).
 *  Order: session and CSRF first (401/403), then id, Idempotency-Key and body (422). */
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiRequest, parseBody, getAcademyIdFromQuery } from "@/lib/api/handler";
import { parentAssignMakeup } from "@/lib/domain/entitlements";
import { idSchema } from "@/lib/validation/ids";

const makeupSchema = z.object({
  destinationOccurrenceId: idSchema,
  reason: z.string().max(500).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ studentId: string; entitlementId: string }> },
): Promise<NextResponse> {
  const { studentId, entitlementId } = await context.params;
  const academyId = getAcademyIdFromQuery(request);
  return handleApiRequest(
    request,
    { role: "parent", academyId, requireCsrf: true },
    async (principal) => {
      if (!idSchema.safeParse(studentId).success || !idSchema.safeParse(entitlementId).success) {
        return NextResponse.json(
          { error: { code: "VALIDATION_FAILED", message: "Invalid ID format" } },
          { status: 422 },
        );
      }
      const idempotencyKey = request.headers.get("idempotency-key") ?? "";
      if (!idempotencyKey.trim()) {
        return NextResponse.json(
          { error: { code: "VALIDATION_FAILED", message: "Idempotency-Key header is required" } },
          { status: 422 },
        );
      }
      const body = await parseBody(request, makeupSchema);
      if (body instanceof NextResponse) return body;
      const result = await parentAssignMakeup(principal, academyId, {
        entitlementId,
        expectedStudentId: studentId,
        destinationOccurrenceId: body.destinationOccurrenceId,
        idempotencyKey: idempotencyKey.trim(),
        reason: body.reason,
      });
      return NextResponse.json(result, { status: 200 });
    },
  );
}
