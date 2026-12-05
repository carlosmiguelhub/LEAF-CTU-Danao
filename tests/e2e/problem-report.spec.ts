import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { readStudentSecret } from "../../src/lib/auth/student-session";
import { readDbConfig } from "../../src/lib/db/config";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const db = readDbConfig();
const live = db !== null && readStudentSecret() !== null;

test.skip(({ isMobile }) => !isMobile, "the student side is tested on a phone");

test("sign-in pages link to Report a Problem with the page they came from", async ({ page }) => {
  await page.goto("/login");
  const link = page.getByRole("link", { name: "Trouble signing in? Report a problem" });
  await expect(link).toHaveAttribute("href", "/report?from=%2Flogin");
  await link.click();
  await expect(page.getByRole("heading", { name: "Report a Problem", level: 1 })).toBeVisible();
  // Signed out: an optional Student ID field and a way back, no bottom bar.
  await expect(page.getByLabel("Student ID (optional)")).toBeVisible();
  await expect(page.getByRole("link", { name: "Back" }).first()).toHaveAttribute("href", "/login");
  await expect(page.getByRole("navigation", { name: "Primary" })).toHaveCount(0);
});

test("an outside link can't be passed as the page", async ({ page }) => {
  await page.goto("/report?from=https://evil.example");
  await expect(page.getByRole("link", { name: "Back" }).first()).toHaveAttribute("href", "/login");
});

test.describe("with the database still a placeholder", () => {
  test.skip(live, "Supabase is configured");

  test("the form says so and can't be sent", async ({ page }) => {
    await page.goto("/report");
    await expect(page.getByText(/Sign-in isn't available yet/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Send report" })).toBeDisabled();
  });
});

test.describe("with a real Supabase", () => {
  test.skip(!live, "needs Supabase and STUDENT_SESSION_SECRET (see docs/PROGRESS.md)");

  test("a signed-out student reports a problem, and a sixth in an hour is refused", async ({ page }) => {
    const sb = createClient(db!.url, db!.serviceRoleKey, { auth: { persistSession: false } });
    const marker = `e2e ${Date.now()}`;
    const send = async (n: number) => {
      await page.goto("/report?from=/activate");
      await page.getByLabel("What is it about?").selectOption("sign_in");
      await page.getByLabel("Message").fill(`${marker} #${n}: my birthdate isn't accepted`);
      await page.getByLabel("Student ID (optional)").fill("1234567");
      await page.getByRole("button", { name: "Send report" }).click();
    };
    await send(1);
    await expect(page.getByRole("heading", { name: "Sent to the SAO" })).toBeVisible();
    const { data } = await sb
      .from("problem_reports")
      .select("page, category, typed_student_id, student_id, ip_key")
      .like("message", `${marker} #1%`)
      .single();
    expect(data).toMatchObject({
      page: "/activate",
      category: "sign_in",
      typed_student_id: "1234567",
      student_id: null,
    });
    expect(data!.ip_key).not.toMatch(/\d+\.\d+\.\d+\.\d+/); // hashed, never the address

    // This device may already have sent some in the last hour; keep sending until refused, at most 5 more.
    let refused = false;
    for (let n = 2; n <= 6 && !refused; n++) {
      await send(n);
      await expect(page.getByText(/Sent to the SAO|sent 5 reports in the last hour/).first()).toBeVisible();
      refused = await page.getByText(/sent 5 reports in the last hour/).isVisible();
    }
    expect(refused).toBe(true);
    await sb.from("problem_reports").delete().like("message", `${marker}%`);
  });
});
