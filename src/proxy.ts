import { NextRequest, NextResponse } from "next/server";
import { buildContentSecurityPolicy, buildSecurityHeaders } from "@/lib/security/headers";

/**
 * Sets the security headers for every request that goes through the proxy
 * (pages and API routes). The header builders live in `lib/security/headers.ts`.
 * The matcher excludes /_next/static, /_next/image and the favicon. The small
 * static set in next.config.ts covers those paths.
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isProduction = process.env.NODE_ENV === "production";
  const csp = buildContentSecurityPolicy({ nonce, isProduction });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  for (const [key, value] of Object.entries(buildSecurityHeaders({ isProduction }))) {
    response.headers.set(key, value);
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
