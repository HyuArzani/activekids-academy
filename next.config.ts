import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@node-rs/argon2"],
  // output: "standalone" removed for Netlify compatibility.
  // Netlify's Next.js Runtime handles routing via serverless functions;
  // standalone output (a single server.js for self-hosting) conflicts with
  // that model. The standard Next.js build output (.next/) works on Netlify,
  // Vercel, and self-hosting (via `next start`).
  reactStrictMode: false,
  // Security headers for pages and API routes are set in src/proxy.ts (CSP
  // with a nonce, frame, referrer, and permissions policies, and HSTS in
  // production only). This block covers only the paths the proxy matcher
  // excludes, so static assets keep `nosniff`.
  async headers() {
    return [
      {
        source: "/_next/static/:path*",
        headers: [{ key: "X-Content-Type-Options", value: "nosniff" }],
      },
      {
        source: "/_next/image/:path*",
        headers: [{ key: "X-Content-Type-Options", value: "nosniff" }],
      },
      {
        source: "/favicon.ico",
        headers: [{ key: "X-Content-Type-Options", value: "nosniff" }],
      },
    ];
  },
};

export default nextConfig;
