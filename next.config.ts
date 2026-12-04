import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@node-rs/argon2"],
  // output: "standalone" removed for Netlify compatibility.
  // Netlify's Next.js Runtime handles routing via serverless functions;
  // standalone output (a single server.js for self-hosting) conflicts with
  // that model. The standard Next.js build output (.next/) works on Netlify,
  // Vercel, and self-hosting (via `next start`).
  reactStrictMode: false,
  // Baseline security headers. CSP nonce generation is handled by proxy.ts.
  async headers() {
    const headers: { key: string; value: string }[] = [
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" });
    return [
      {
        source: "/:path*",
        headers,
      },
    ];
  },
};

export default nextConfig;
