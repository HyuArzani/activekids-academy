/**
 * Unit tests for the pure security-header builders used by src/proxy.ts.
 *
 * Covers the production and development CSP and the HSTS rule.
 */
import { describe, expect, test } from "bun:test";
import { buildContentSecurityPolicy, buildSecurityHeaders } from "@/lib/security/headers";

const NONCE = "bm9uY2UtdGVzdA==";

function directive(csp: string, name: string): string {
  const found = csp.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name} `));
  if (!found) throw new Error(`missing directive ${name}`);
  return found;
}

describe("buildContentSecurityPolicy", () => {
  test("production script-src has the nonce and no 'unsafe-eval'", () => {
    const csp = buildContentSecurityPolicy({ nonce: NONCE, isProduction: true });
    const script = directive(csp, "script-src");
    expect(script).toContain(`'nonce-${NONCE}'`);
    expect(script).toContain("'strict-dynamic'");
    expect(script).not.toContain("'unsafe-eval'");
    expect(script).not.toContain("'unsafe-inline'");
  });

  test("development script-src adds 'unsafe-eval' and keeps the nonce", () => {
    const csp = buildContentSecurityPolicy({ nonce: NONCE, isProduction: false });
    const script = directive(csp, "script-src");
    expect(script).toContain("'unsafe-eval'");
    expect(script).toContain(`'nonce-${NONCE}'`);
  });

  test("style-src keeps the nonce and has no 'unsafe-inline' for elements", () => {
    for (const isProduction of [true, false]) {
      const csp = buildContentSecurityPolicy({ nonce: NONCE, isProduction });
      const style = directive(csp, "style-src");
      expect(style).toBe(`style-src 'self' 'nonce-${NONCE}'`);
    }
  });

  test("style-src-attr allows inline style attributes in both modes", () => {
    for (const isProduction of [true, false]) {
      const csp = buildContentSecurityPolicy({ nonce: NONCE, isProduction });
      expect(directive(csp, "style-src-attr")).toBe("style-src-attr 'unsafe-inline'");
    }
  });

  test("keeps the restrictive directives in both modes", () => {
    for (const isProduction of [true, false]) {
      const csp = buildContentSecurityPolicy({ nonce: NONCE, isProduction });
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("object-src 'none'");
      expect(csp).toContain("base-uri 'self'");
      expect(csp).toContain("frame-ancestors 'self'");
      expect(csp).toContain("form-action 'self'");
      expect(csp).toContain("frame-src https://www.youtube-nocookie.com https://www.youtube.com");
    }
  });

  test("each call uses the nonce it was given", () => {
    const a = buildContentSecurityPolicy({ nonce: "aaa", isProduction: true });
    const b = buildContentSecurityPolicy({ nonce: "bbb", isProduction: true });
    expect(a).toContain("'nonce-aaa'");
    expect(a).not.toContain("'nonce-bbb'");
    expect(b).toContain("'nonce-bbb'");
  });
});

describe("buildSecurityHeaders", () => {
  test("production sends HSTS", () => {
    const headers = buildSecurityHeaders({ isProduction: true });
    expect(headers["Strict-Transport-Security"]).toBe("max-age=31536000; includeSubDomains");
  });

  test("development does not send HSTS", () => {
    const headers = buildSecurityHeaders({ isProduction: false });
    expect(headers["Strict-Transport-Security"]).toBeUndefined();
  });

  test("both modes send the frame, sniffing, referrer and permissions headers", () => {
    for (const isProduction of [true, false]) {
      const headers = buildSecurityHeaders({ isProduction });
      expect(headers["X-Frame-Options"]).toBe("SAMEORIGIN");
      expect(headers["X-Content-Type-Options"]).toBe("nosniff");
      expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
      expect(headers["Permissions-Policy"]).toBe("camera=(), microphone=(), geolocation=()");
    }
  });
});
