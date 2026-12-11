import type { PublicNavId } from "@/components/public/PublicSiteChrome";

/**
 * Nav and footer links that point at a section. Each one is hidden when that
 * section has no content. Pure functions only, so the rule is unit-tested
 * with data and shared by every public view.
 */

export interface NavContact {
  phone?: string;
  email?: string;
  whatsapp?: string;
}

/** The part of a landing response that decides the links. */
export interface NavSourcePage {
  content?: {
    coaches?: unknown[];
    schedules?: unknown[];
    contact?: NavContact;
  };
}

/** The part of `publicSiteConfig` that decides the links. */
export interface NavSourceConfig {
  contact: NavContact;
  socialLinks: Record<string, string | undefined>;
  coaches: { profiles: readonly unknown[] };
}

/** All three content-dependent links. Used while the content is unknown. */
export const ALL_CONTENT_NAV_IDS: readonly PublicNavId[] = ["coaches", "schedule", "contact"];

/**
 * Returns the nav ids to hide for a page. `page` is the landing response for
 * the academy, or null when it is not loaded. With null, only the config is
 * used, so a coach or contact that exists only in the CMS is not shown yet.
 *
 * - `coaches`: hidden when the config and the CMS content have no coaches.
 * - `schedule`: hidden when the CMS content has no schedules.
 * - `contact`: hidden when no phone, email, WhatsApp or social link is set.
 *   The CMS contact replaces the config contact when it is present.
 */
export function computeHiddenNav(
  page: NavSourcePage | null | undefined,
  config: NavSourceConfig,
): PublicNavId[] {
  const cmsCoaches = page?.content?.coaches ?? [];
  const hasCoaches = config.coaches.profiles.length > 0 || cmsCoaches.length > 0;
  const hasSchedule = (page?.content?.schedules?.length ?? 0) > 0;
  const contact = page?.content?.contact ?? config.contact;
  const hasContact = Boolean(
    contact.phone || contact.email || contact.whatsapp ||
      Object.values(config.socialLinks).some(Boolean),
  );
  const hidden: PublicNavId[] = [];
  if (!hasCoaches) hidden.push("coaches");
  if (!hasSchedule) hidden.push("schedule");
  if (!hasContact) hidden.push("contact");
  return hidden;
}

/**
 * The hidden list for a view that loads the landing response itself (register
 * and status). A link appears only when its content is known to exist, so the
 * list is ALL_CONTENT_NAV_IDS until the response for this academy has arrived.
 */
export function hiddenNavFor(
  loaded: { academyId: string; page: NavSourcePage } | null,
  academyId: string,
  config: NavSourceConfig,
): PublicNavId[] {
  if (!loaded || loaded.academyId !== academyId) return [...ALL_CONTENT_NAV_IDS];
  return computeHiddenNav(loaded.page, config);
}
