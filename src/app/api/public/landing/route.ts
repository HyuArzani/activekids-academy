/**
 * GET /api/public/landing?academyId=X
 *
 * Returns the PUBLISHED landing page content for an academy. Unauthenticated.
 * Draft content is NEVER returned by this endpoint.
 *
 * The academyId is the public identifier — it's a UUID, not a secret.
 * Cross-academy access is fine (the published content is public).
 */
import { type NextRequest, NextResponse } from "next/server";
import { getPublishedLandingPage } from "@/lib/domain/cms";
import { getDb } from "@/lib/db";
import { publicSiteConfig } from "@/config/public-site";

const DEFAULT_ACADEMY_ID = "00000000-0000-0000-0000-000000000001";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const academyId = request.nextUrl.searchParams.get("academyId");
  if (!academyId || academyId.trim() === "") {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "academyId query parameter is required" } },
      { status: 422 },
    );
  }
  try {
    const page = await getPublishedLandingPage(academyId, getDb());
    const response = NextResponse.json(page);
    response.headers.set("Cache-Control", "public, s-maxage=300, stale-while-revalidate=86400");
    return response;
  } catch (err) {
    // Safe error mapping — never leaks DB/stack details.
    const isNotFound = err instanceof Error && "code" in err && (err as { code: string }).code === "NOT_FOUND";
    if (isNotFound && academyId === DEFAULT_ACADEMY_ID) {
      const response = NextResponse.json({
        academyId,
        academyName: publicSiteConfig.academyName,
        content: {
          hero: {
            title: "MAIN. BELAJAR.",
            subtitle: publicSiteConfig.landing.hero.description,
            ctaText: "Gabung Sekarang",
          },
          about: {
            title: publicSiteConfig.landing.about.title,
            body: publicSiteConfig.landing.about.description,
          },
          programs: publicSiteConfig.landing.programs.map((program) => ({
            name: program.name,
            description: program.description,
          })),
          coaches: [],
          schedules: [],
        },
        publishedAt: new Date(0).toISOString(),
        versionNumber: 0,
        gallery: [],
        videos: [],
      });
      response.headers.set("Cache-Control", "public, s-maxage=300, stale-while-revalidate=86400");
      return response;
    }
    const status = isNotFound ? 404 : 500;
    const message = isNotFound ? "Belum ada halaman publik untuk akademi ini." : "Gagal memuat halaman publik.";
    return NextResponse.json(
      { error: { code: isNotFound ? "NOT_FOUND" : "UPSTREAM_ERROR", message } },
      { status },
    );
  }
}
