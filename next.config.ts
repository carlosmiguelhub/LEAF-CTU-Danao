import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // `pnpm dev` only: other hostnames allowed to load dev scripts, e.g. this PC's Wi-Fi IP for testing on a
  // phone. Comma-separated in DEV_ORIGINS (.env.local). Without it the page loads but nothing on it works.
  allowedDevOrigins: (process.env.DEV_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  experimental: {
    // Imports send up to 10,000 checked rows (~2 MB) to a server action. Vercel caps bodies at 4.5 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy",
            value: "base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'",
          },
        ],
      },
    ];
  },
};

// withSerwist keeps esbuild out of the server bundle; it builds the service worker (src/app/serwist).
export default withSerwist(nextConfig);
