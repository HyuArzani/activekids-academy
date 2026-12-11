/**
 * GET /api/public/landing?academyId=X
 *
 * Returns the PUBLISHED landing page content for an academy. Unauthenticated.
 * Draft content is NEVER returned by this endpoint.
 *
 * The academyId is the public identifier — it's a UUID, not a secret.
 * Cross-academy access is fine (the published content is public).
 *
 * Status codes: 422 when academyId is missing or not UUID-shaped, 404 when
 * the academy has no published page, 500 for other failures. Messages are
 * Bahasa Indonesia.
 *
 * The default academy has a fallback built only from `publicSiteConfig`, so
 * the fallback copy has one source of truth.
 */
import { type NextRequest, NextResponse } from "next/server";
import { getPublishedLandingPage } from "@/lib/domain/cms";
import { getDb } from "@/lib/db";
import { publicSiteConfig } from "@/config/public-site";
import { isUuidShape } from "@/lib/domain/public-validation";
import { DEFAULT_PUBLIC_ACADEMY_ID } from "@/lib/domain/public-academy";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const academyId = request.nextUrl.searchParams.get("academyId")?.trim() ?? "";
  if (academyId === "") {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "ID akademi wajib diisi." } },
      { status: 422 },
    );
  }
  if (!isUuidShape(academyId)) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "ID akademi tidak valid." } },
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
    if (isNotFound && academyId === DEFAULT_PUBLIC_ACADEMY_ID) {
      const response = NextResponse.json({
        academyId,
        academyName: publicSiteConfig.academyName,
        content: {
          hero: {
            title: `${publicSiteConfig.landing.hero.title} ${publicSiteConfig.landing.hero.accentTitle}`,
            subtitle: publicSiteConfig.landing.hero.description,
            ctaText: publicSiteConfig.landing.hero.ctaText,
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
