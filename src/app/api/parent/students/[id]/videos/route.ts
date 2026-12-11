/** GET /api/parent/students/:id/videos?academyId=X — parent lists child's published videos (read-only). */
import { type NextRequest, NextResponse } from "next/server";
import { handleApiRequest, getAcademyIdFromQuery } from "@/lib/api/handler";
import { listPublishedStudentVideosForParent } from "@/lib/domain/student-videos";
import { idSchema } from "@/lib/validation/ids";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id: studentId } = await context.params;
  const academyId = getAcademyIdFromQuery(request);
  // Session and role first (401/403). Then the id check (422). A student the
  // parent is not linked to gets 404 from the domain function.
  return handleApiRequest(request, { role: "parent", academyId }, async (principal) => {
    if (!idSchema.safeParse(studentId).success) {
      return NextResponse.json({ error: { code: "VALIDATION_FAILED", message: "Invalid student ID format" } }, { status: 422 });
    }
    const videos = await listPublishedStudentVideosForParent(principal, academyId, studentId);
    return NextResponse.json({ videos });
  });
}
