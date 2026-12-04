/** GET /api/admin/registrations/:id?academyId=X — application detail. */
import { type NextRequest, NextResponse } from "next/server";
import { handleApiRequest, getAcademyIdFromQuery } from "@/lib/api/handler";
import { getRegistrationApplication } from "@/lib/domain/registration";
import { idSchema } from "@/lib/validation/ids";


export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await context.params;
  const uuidCheck = idSchema.safeParse(id);
  if (!uuidCheck.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "Invalid application ID" } },
      { status: 422 },
    );
  }
  const academyId = getAcademyIdFromQuery(request);
  return handleApiRequest(request, { role: "admin", academyId }, async (principal) => {
    const application = await getRegistrationApplication(principal, academyId, id);
    return NextResponse.json({ application });
  });
}
