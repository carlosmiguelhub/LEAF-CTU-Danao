import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { hashPassword } from "../../src/lib/auth/password";
import { readStudentSecret } from "../../src/lib/auth/student-session";
import { readDbConfig } from "../../src/lib/db/config";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const db = readDbConfig();
const live = db !== null && readStudentSecret() !== null;

test.skip(({ isMobile }) => !isMobile, "the student side is tested on a phone");

test("the rating form needs a signed-in student", async ({ page }) => {
  await page.goto("/rate/1");
  await expect(page).toHaveURL(/\/login$/);
});

test.describe("with a real Supabase", () => {
  test.skip(!live, "needs Supabase and STUDENT_SESSION_SECRET (see docs/PROGRESS.md)");
  test.describe.configure({ mode: "serial" });

  const sb = () => createClient(db!.url, db!.serviceRoleKey, { auth: { persistSession: false } });
  const studentId = String(8_000_000 + Math.floor(Math.random() * 999_999)).slice(0, 7);
  const ids: { period?: number; student?: number } = {};
  type Result = { data: unknown; error: { message: string } | null };
  /** The data of a Supabase result, or throw its error. */
  const ok = (r: Result): unknown => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };
  /** The id of the one row a result returned. */
  const idOf = (r: Result) => (ok(r) as { id: number }).id;
  const rows = (r: Result) => ok(r) as unknown[];

  test.beforeAll(async () => {
    const open = rows(await sb().from("evaluation_periods").select("id").eq("status", "open"));
    test.skip(open.length > 0, "another period is open in this database");

    // A far-future term with one class, one signed-up student in its section, and an open period.
    const semester = ok(await sb().rpc("ensure_semester", { p_year: "2099-2100", p_term: "summer" })) as number;
    const cot = idOf(await sb().from("colleges").select("id").eq("code", "COT").single());
    const bsit = idOf(await sb().from("programs").select("id").eq("code", "BSIT").single());
    const section = ok(
      await sb().rpc("ensure_section", {
        p_semester: semester,
        p_program: bsit,
        p_year: 4,
        p_block: "Z",
        p_shift: "Day",
      }),
    ) as number;
    const instructor = idOf(
      await sb()
        .from("instructors")
        .upsert(
          { college_id: cot, last_name: "E2e", first_name: "Rater" },
          { onConflict: "college_id,last_name,first_name" },
        )
        .select("id")
        .single(),
    );
    const subject = idOf(
      await sb()
        .from("subjects")
        .upsert(
          { college_id: cot, course_code: "E2E 101", title: "End to End" },
          { onConflict: "college_id,course_code" },
        )
        .select("id")
        .single(),
    );
    await sb()
      .from("classes")
      .upsert(
        { semester_id: semester, instructor_id: instructor, subject_id: subject, section_id: section },
        { onConflict: "semester_id,instructor_id,subject_id,section_id" },
      );
    ids.student = idOf(
      await sb()
        .from("students")
        .insert({
          student_id: studentId,
          last_name: "Rater",
          first_name: "Ria",
          college_id: cot,
          password_hash: await hashPassword("rate them all 1"),
          claimed_at: new Date().toISOString(),
          consent_at: new Date().toISOString(),
        })
        .select("id")
        .single(),
    );
    ok(await sb().from("student_sections").insert({ student_id: ids.student, section_id: section }));
    const existing = rows(
      await sb().from("evaluation_periods").select("id").eq("semester_id", semester).neq("status", "cancelled"),
    );
    if (existing.length) throw new Error("the e2e term already has a period: clean up 2099-2100 Summer first");
    ids.period = idOf(await sb().from("evaluation_periods").insert({ semester_id: semester }).select("id").single());
    ok(await sb().from("period_colleges").insert({ period_id: ids.period, college_id: cot }));
    ok(await sb().rpc("open_period", { p_period: ids.period, p_actor: "00000000-0000-0000-0000-000000000000" }));
  });

  test.afterAll(async () => {
    if (ids.period) await sb().rpc("close_period", { p_period: ids.period, p_actor: "e2e" });
  });

  test("rate one class end to end", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/login");
    await page.getByLabel("Student ID").fill(studentId);
    await page.getByLabel("Password", { exact: true }).fill("rate them all 1");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/forms$/);
    await expect(page.getByText("0 of 1 forms done")).toBeVisible();

    await page.getByRole("link", { name: "Continue: E2E 101" }).click();
    await expect(page.getByText("Step 1 of 4 · Part I")).toBeVisible();
    for (const part of ["I", "II", "III"]) {
      const radios = page.getByRole("radiogroup");
      const n = await radios.count();
      for (let i = 0; i < n; i++) await radios.nth(i).getByRole("radio").first().click();
      await expect(page.getByText(`${n} of ${n} rated`)).toBeVisible();
      await page
        .getByRole("button", { name: part === "III" ? "Review" : part === "I" ? "Part II" : "Part III" })
        .last()
        .click();
    }
    await expect(page.getByRole("heading", { name: "Review your answers" })).toBeVisible();
    await expect(page.getByText("30 of 30 rated")).toBeVisible();
    await page.getByLabel(/Comments or suggestions/).fill("Clear and patient.");

    // Answers survive a reload (autosaved).
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
    await page.reload();
    await expect(page.getByText("Step 4 of 4 · Review")).toBeVisible();
    await expect(page.getByLabel(/Comments or suggestions/)).toHaveValue("Clear and patient.");

    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(page).toHaveURL(/\/done$/);
    await expect(page.getByRole("heading", { name: "All done. Thank you!" })).toBeVisible();
    await expect(page.getByText("Nothing to print")).toBeVisible();
    await expect(page.getByText(/\d\.\d\d/)).toHaveCount(0); // never a score

    await page.goto("/forms");
    await expect(page.getByText("Your form is done. Thank you!")).toBeVisible();
  });
});
