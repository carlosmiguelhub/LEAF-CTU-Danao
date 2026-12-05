import { expect, test } from "@playwright/test";

/**
 * The PDF reports render inside Next's own runtime (the numbers themselves are checked against the hand-worked
 * fixture in tests/db/results.test.ts). /dev/report uses made-up data and is gone in production builds.
 */

test.skip(({ isMobile }) => isMobile, "reports are on the SAO side, desktop only");

test("the sample PDFs render on long bond in development, and don't exist in production", async ({ request }) => {
  for (const path of ["/dev/report", "/dev/report?kind=instructor"]) {
    const res = await request.get(path);
    if (process.env.E2E_PROD) {
      expect(res.status(), path).toBe(404);
      continue;
    }
    expect(res.status(), path).toBe(200);
    expect(res.headers()["content-type"], path).toBe("application/pdf");
    const body = (await res.body()).toString("latin1");
    expect(body.startsWith("%PDF-"), path).toBe(true);
    expect(body, path).toMatch(/\/MediaBox \[0 0 612 936\]/);
  }
});
