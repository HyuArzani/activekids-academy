/**
 * Pure builders for the response security headers. Used by `src/proxy.ts`.
 * No request or environment access here, so tests can call them directly.
 */

export interface SecurityHeaderOptions {
  /** Per-request CSP nonce. */
  nonce: string;
  /** True for production builds. Development needs eval and must not send HSTS. */
  isProduction: boolean;
}

/**
 * Builds the Content-Security-Policy for one response.
 *
 * - `'unsafe-eval'` is added only outside production. React uses eval in
 *   development to rebuild server error stacks (Next.js CSP guide).
 * - `style-src-attr 'unsafe-inline'` lets style attributes that UI libraries
 *   set (for example Radix's toast viewport) work. Style elements still need
 *   the nonce, because `style-src` has no 'unsafe-inline'.
 */
export function buildContentSecurityPolicy({ nonce, isProduction }: SecurityHeaderOptions): string {
  const scriptSrc = ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"];
  if (!isProduction) scriptSrc.push("'unsafe-eval'");

  return [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' https:",
    "frame-src https://www.youtube-nocookie.com https://www.youtube.com",
    "connect-src 'self'",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'self'",
    "form-action 'self'",
  ].join("; ");
}

/**
 * The non-CSP headers. HSTS is sent only in production, so plain-HTTP
 * localhost in development does not receive it.
 */
export function buildSecurityHeaders({ isProduction }: { isProduction: boolean }): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Frame-Options": "SAMEORIGIN",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  };
  if (isProduction) {
    headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  }
  return headers;
}
