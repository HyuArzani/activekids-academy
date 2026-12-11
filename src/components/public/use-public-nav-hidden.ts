"use client";

import { useEffect, useState } from "react";
import { publicSiteConfig } from "@/config/public-site";
import { hiddenNavFor, type NavSourcePage } from "@/components/public/public-nav";
import type { PublicNavId } from "@/components/public/PublicSiteChrome";

/**
 * Loads the landing response for the academy and returns the nav ids to hide.
 * Used by the register and status views, which show the same nav as the
 * landing page. Nothing is hidden only while loading or on a failed request.
 */
export function usePublicNavHidden(academyId: string, enabled: boolean): PublicNavId[] {
  const [loaded, setLoaded] = useState<{ academyId: string; page: NavSourcePage } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(
          `/api/public/landing?academyId=${encodeURIComponent(academyId)}`,
        );
        if (cancelled || !response.ok) return;
        const page = (await response.json()) as NavSourcePage;
        if (!cancelled) setLoaded({ academyId, page });
      } catch {
        // The links stay hidden.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [academyId, enabled]);

  return hiddenNavFor(enabled ? loaded : null, academyId, publicSiteConfig);
}
