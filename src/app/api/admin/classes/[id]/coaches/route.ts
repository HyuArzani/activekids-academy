/** GET /api/admin/classes/:id/coaches?academyId=X — coaches of the academy and the coaches assigned to this class.
 *  POST /api/admin/classes/:id/coaches?academyId=X — body { coachUserId }: assign a coach to the class.
 *  DELETE /api/admin/classes/:id/coaches?academyId=X — body { coachUserId }: remove a coach from the class. */
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiRequest, parseBody, getAcademyIdFromQuery } from "@/lib/api/handler";
import { getDb } from "@/lib/db";
import {
  assignCoachToClass,
  listAcademyCoaches,
  listClassCoaches,
  removeCoachFromClass,
} from "@/lib/domain/coach-assignments";
import { idSchema } from "@/lib/validation/ids";

const coachBodySchema = z.object({
  coachUserId: idSchema,
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id: classId } = await context.params;
  const idCheck = idSchema.safeParse(classId);
  if (!idCheck.success) return NextResponse.json({ error: { code: "VALIDATION_FAILED", message: "Invalid class ID" } }, { status: 422 });
  const academyId = getAcademyIdFromQuery(request);
  return handleApiRequest(request, { role: "admin", academyId }, async (principal) => {
    const db = getDb();
    const coaches = await listAcademyCoaches(principal, academyId, db);
    const assigned = await listClassCoaches(principal, academyId, classId, db);
    return NextResponse.json({ coaches, assigned });
  });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id: classId } = await context.params;
  const idCheck = idSchema.safeParse(classId);
  if (!idCheck.success) return NextResponse.json({ error: { code: "VALIDATION_FAILED", message: "Invalid class ID" } }, { status: 422 });
  const academyId = getAcademyIdFromQuery(request);
  return handleApiRequest(request, { role: "admin", academyId, requireCsrf: true }, async (principal) => {
    const body = await parseBody(request, coachBodySchema);
    if (body instanceof NextResponse) return body;
    const result = await assignCoachToClass(principal, academyId, classId, body.coachUserId);
    return NextResponse.json(result, { status: 201 });
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id: classId } = await context.params;
  const idCheck = idSchema.safeParse(classId);
  if (!idCheck.success) return NextResponse.json({ error: { code: "VALIDATION_FAILED", message: "Invalid class ID" } }, { status: 422 });
  const academyId = getAcademyIdFromQuery(request);
  return handleApiRequest(request, { role: "admin", academyId, requireCsrf: true }, async (principal) => {
    const body = await parseBody(request, coachBodySchema);
    if (body instanceof NextResponse) return body;
    const result = await removeCoachFromClass(principal, academyId, classId, body.coachUserId);
    return NextResponse.json(result);
  });
}
