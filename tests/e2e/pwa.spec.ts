import { expect, test } from "@playwright/test";

/**
 * The installable PWA (docs/SPEC.md > Installable PWA). The service worker only runs in a production build:
 * `E2E_PROD=1 pnpm test:e2e` builds and starts one; under `pnpm dev` the worker tests skip.
 */
const prod = !!process.env.E2E_PROD;

test.skip(({ isMobile }) => !isMobile, "the student side is tested on a phone");

test("the manifest makes LEAF installable and opens on My forms", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m).toMatchObject({ short_name: "LEAF", start_url: "/forms", display: "standalone", theme_color: "#6750A4" });
  const purposes = (m.icons as { sizes: string; purpose: string }[]).map((i) => `${i.sizes} ${i.purpose}`);
  expect(purposes).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
  for (const icon of m.icons as { src: string }[]) expect((await request.get(icon.src)).ok()).toBe(true);
});

test("the offline page says answers are kept on the phone", async ({ page }) => {
  await page.goto("/offline");
  await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
  await expect(
    page.getByText("Your answers are saved on this phone and will be sent when you're back online."),
  ).toBeVisible();
});

test.describe("service worker", () => {
  test.skip(!prod, "runs on a production build: E2E_PROD=1 pnpm test:e2e");

  test("caches the shell only, and shows the offline page when the network is gone", async ({ page, context }) => {
    await page.goto("/login");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload(); // now controlled by the worker
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    // Nothing but the app shell is stored: no page with a name or an answer, no sign-in page.
    const cached = await page.evaluate(async () => {
      const urls: string[] = [];
      for (const name of await caches.keys()) {
        for (const req of await (await caches.open(name)).keys()) {
          const u = new URL(req.url);
          // Google Fonts (the icon font) may be cached too; from LEAF itself, only the shell.
          if (u.origin === location.origin) urls.push(u.pathname);
        }
      }
      return urls;
    });
    expect(cached).toContain("/offline");
    for (const path of cached) expect(path).toMatch(/^\/(offline$|icons\/|_next\/static\/)/);

    await context.setOffline(true);
    await page.goto("/forms");
    await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
    await context.setOffline(false);
  });

  test("the SAO side gets no offline page", async ({ page, context }) => {
    await page.goto("/login");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await context.setOffline(true);
    await expect(page.goto("/admin/login")).rejects.toThrow();
    await context.setOffline(false);
  });
});
