/**
 * The academy the public pages use when the URL names none. This is the seed
 * academy id. Every public file takes it from here; there is no second copy.
 */
export const DEFAULT_PUBLIC_ACADEMY_ID = "00000000-0000-0000-0000-000000000001";

/** The academy id from a `?academyId=` value. An empty value means the default. */
export function publicAcademyIdFromParam(raw: string | null | undefined): string {
  const value = raw?.trim() ?? "";
  return value === "" ? DEFAULT_PUBLIC_ACADEMY_ID : value;
}

/**
 * Adds `academyId` to a public link so the next view stays on the same
 * academy. Links for the default academy stay unchanged. A hash is kept last.
 */
export function hrefWithAcademy(href: string, academyId: string | undefined): string {
  if (!academyId || academyId === DEFAULT_PUBLIC_ACADEMY_ID) return href;
  const hashAt = href.indexOf("#");
  const base = hashAt === -1 ? href : href.slice(0, hashAt);
  const hash = hashAt === -1 ? "" : href.slice(hashAt);
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}academyId=${encodeURIComponent(academyId)}${hash}`;
}
