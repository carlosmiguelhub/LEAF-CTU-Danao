import { existsSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { type SupabaseClient, createClient } from "@supabase/supabase-js";
import jsQR from "jsqr";
import { readAuthConfig } from "../../src/lib/auth/config";
import { readDbConfig } from "../../src/lib/db/config";
import { base32Decode, msToNextStep, totp } from "./support/totp";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const db = readDbConfig();
const live = readAuthConfig() !== null && db !== null;

test.skip(
  ({ isMobile }) => isMobile,
  "SAO pages run in the desktop project; the sign-in test also checks a phone width",
);

test("an SAO page without a session goes to the sign-in page", async ({ page }) => {
  for (const path of [
    "/admin",
    "/admin/imports",
    "/admin/records?tab=students",
    "/admin/periods?edit=new",
    "/admin/progress?section=1",
    "/admin/problem-reports?view=1",
    "/admin/settings?tab=audit",
    "/admin/results?show=flagged",
    "/admin/results/1?period=1",
    "/admin/reports?college=1",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/login$/);
  }
  await expect(page.getByRole("heading", { name: "LEAF SAO Sign In" })).toBeVisible();
});

test("CSV and PDF downloads need an SAO session", async ({ request }) => {
  for (const path of [
    "/admin/progress/reminders",
    "/admin/results/export",
    "/admin/reports/college?period=1&college=1",
    "/admin/reports/instructor?period=1&instructor=1",
  ]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect([302, 303, 307, 308], path).toContain(res.status());
    expect(res.headers()["location"], path).toMatch(/\/admin\/login/);
    expect(res.headers()["content-type"] ?? "", path).not.toMatch(/csv|pdf/);
  }
});

test("the scheduled close job refuses callers without the cron secret", async ({ request }) => {
  expect((await request.get("/api/cron/close-periods")).status()).toBe(401);
  const wrong = await request.get("/api/cron/close-periods", { headers: { authorization: "Bearer not-the-secret" } });
  expect(wrong.status()).toBe(401);
});

test.describe("with Supabase still a placeholder", () => {
  test.skip(live, "Supabase is configured");

  test("the sign-in page says so and can't be submitted", async ({ page }, info) => {
    await page.goto("/admin/login");
    await expect(page.getByText(/Supabase is not configured/)).toBeVisible();
    await expect(page.getByLabel("SAO email address")).toBeDisabled();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeDisabled();
    await page.screenshot({ path: `test-results/admin-login-${info.project.name}.png`, fullPage: true });
  });
});

test.describe("with a real Supabase", () => {
  test.skip(!live, "needs a Supabase project or `pnpm supabase start` (see CLAUDE.md)");

  let service: SupabaseClient;
  const made: string[] = [];
  const stamp = Date.now();

  test.beforeAll(() => {
    service = createClient(db!.url, db!.serviceRoleKey, { auth: { persistSession: false } });
  });
  test.afterAll(async () => {
    for (const id of made) await service.auth.admin.deleteUser(id);
  });

  async function makeUser(email: string, password: string, admin: boolean) {
    const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    made.push(data.user.id);
    if (admin) {
      const { error: e } = await service
        .from("admins")
        .insert({ user_id: data.user.id, email, display_name: "Test Admin", must_choose_password: true });
      if (e) throw e;
    }
    return data.user.id;
  }

  async function signIn(page: Page, email: string, password: string) {
    await page.goto("/admin/login");
    await page.getByLabel("SAO email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
  }

  test("first sign-in: temporary password, authenticator, own password, dashboard; then sign in again", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const email = `e2e-admin-${stamp}@example.com`;
    await makeUser(email, "Temp-password-1234", true);

    await signIn(page, email, "Temp-password-1234");
    await expect(page).toHaveURL(/\/admin\/setup-2fa$/);
    const typed = ((await page.locator("code").textContent()) ?? "").replace(/\s/g, "");
    const key = base32Decode(typed);

    // The QR scans at the size the page shows it, and carries the same key as the typed setup key.
    const shot = await page.getByAltText("QR code for your authenticator app").evaluate((img: HTMLImageElement) => {
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext("2d")!;
      g.drawImage(img, 0, 0, c.width, c.height);
      return { w: c.width, h: c.height, data: Array.from(g.getImageData(0, 0, c.width, c.height).data) };
    });
    const scanned = jsQR(Uint8ClampedArray.from(shot.data), shot.w, shot.h)?.data ?? "";
    expect(scanned).toMatch(/^otpauth:\/\/totp\//);
    expect(new URL(scanned).searchParams.get("secret")).toBe(typed);
    await page.getByLabel("Authenticator code").fill(totp(key));
    await page.getByRole("button", { name: "Verify and activate" }).click();

    await expect(page).toHaveURL(/\/admin\/new-password$/);
    await page.getByLabel("New password").fill("my own long passphrase");
    await page.getByLabel("Type it again").fill("my own long passphrase");
    await page.getByRole("button", { name: "Save and continue" }).click();

    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();

    // Wide screens: the sidebar collapses to icons and stays that way after a reload.
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await page.reload();
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeVisible();

    // Phones: the sidebar is a slide-in menu behind ☰.
    const wide = page.viewportSize()!;
    await page.setViewportSize({ width: 390, height: 844 });
    const nav = page.getByRole("navigation", { name: "Primary" });
    await expect(nav).toBeHidden();
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(nav).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(nav).toBeHidden();
    await page.setViewportSize(wide);

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);

    // A later sign-in asks for a fresh code (wait for the next 30-second step so it isn't the same one).
    await page.waitForTimeout(msToNextStep() + 1_000);
    await signIn(page, email, "my own long passphrase");
    await expect(page).toHaveURL(/\/admin\/verify$/);
    await page.getByLabel("Authenticator code").fill(totp(key));
    await page.getByRole("button", { name: "Verify and sign in" }).click();
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  });

  test("a Supabase user who is not in the admins table is refused", async ({ page }) => {
    const email = `e2e-stranger-${stamp}@example.com`;
    await makeUser(email, "Stranger-password-1234", false);
    await signIn(page, email, "Stranger-password-1234");
    await expect(page.getByText("This account can't sign in to the SAO site.")).toBeVisible();
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("wrong passwords lock the email for 15 minutes after 5 tries", async ({ page }) => {
    const email = `e2e-locked-${stamp}@example.com`;
    await makeUser(email, "Right-password-1234", true);
    for (let i = 0; i < 5; i++) await signIn(page, email, `wrong-${i}`);
    await expect(page.getByText(/Too many tries/)).toBeVisible();
    await signIn(page, email, "Right-password-1234");
    await expect(page.getByText(/Too many tries/)).toBeVisible();
  });
});
