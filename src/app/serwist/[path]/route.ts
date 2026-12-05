import { randomUUID } from "node:crypto";
import { createSerwistRoute } from "@serwist/turbopack";

/**
 * Serves the service worker at /serwist/sw.js (bundled from src/app/sw.ts with esbuild at build time).
 * Precached: every CSS file, the app icons and /offline. The JS chunks are cached as pages load them, so a
 * phone doesn't download the SAO side's spreadsheet and PDF code. /offline gets a new revision every build.
 */
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: "src/app/sw.ts",
  useNativeEsbuild: true,
  globPatterns: [".next/static/**/*.css", "public/icons/*.png"],
  additionalPrecacheEntries: [{ url: "/offline", revision: process.env.VERCEL_GIT_COMMIT_SHA ?? randomUUID() }],
});
