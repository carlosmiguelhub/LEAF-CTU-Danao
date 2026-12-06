import { existsSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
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
  const offlineId = String(Number(studentId) + 1);
  const ids: { period?: number; student?: number; offline?: number } = {};
  type Result = { data: unknown; error: { message: string } | null };
  /** The data of a Supabase result, or throw its error. */
  const ok = (r: Result): unknown => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };
  /** The id of the one row a result returned. */
  const idOf = (r: Result) => (ok(r) as { id: number }).id;
  const rows = (r: Result) => ok(r) as unknown[];

  test.beforeAll(async ({}, info) => {
    // The file-level phone-only skip applies to tests, not to this hook: skip here too, or the desktop
    // project would build a second period alongside the phone one.
    test.skip(!info.project.use.isMobile, "the student side is tested on a phone");
    const open = rows(await sb().from("evaluation_periods").select("id").eq("status", "open"));
    test.skip(open.length > 0, "another period is open in this database");

    // A far-future term of its own (a closed period from an earlier run or retry would block a fixed one),
    // with one class, one signed-up student in its section, and an open period.
    const year = 2100 + Math.floor(Math.random() * 7000);
    const semester = ok(
      await sb().rpc("ensure_semester", { p_year: `${year}-${year + 1}`, p_term: "summer" }),
    ) as number;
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
    const addStudent = async (id: string, first: string) => {
      const row = idOf(
        await sb()
          .from("students")
          .insert({
            student_id: id,
            last_name: "Rater",
            first_name: first,
            college_id: cot,
            password_hash: await hashPassword("rate them all 1"),
            claimed_at: new Date().toISOString(),
            consent_at: new Date().toISOString(),
          })
          .select("id")
          .single(),
      );
      ok(await sb().from("student_sections").insert({ student_id: row, section_id: section }));
      return row;
    };
    ids.student = await addStudent(studentId, "Ria");
    ids.offline = await addStudent(offlineId, "Off");
    const existing = rows(
      await sb().from("evaluation_periods").select("id").eq("semester_id", semester).neq("status", "cancelled"),
    );
    if (existing.length) throw new Error(`the e2e term ${year}-${year + 1} Summer already has a period: run again`);
    ids.period = idOf(await sb().from("evaluation_periods").insert({ semester_id: semester }).select("id").single());
    ok(await sb().from("period_colleges").insert({ period_id: ids.period, college_id: cot }));
    ok(await sb().rpc("open_period", { p_period: ids.period, p_actor: "00000000-0000-0000-0000-000000000000" }));
  });

  test.afterAll(async () => {
    if (ids.period) await sb().rpc("close_period", { p_period: ids.period, p_actor: "e2e" });
  });

  async function signIn(page: Page, id: string) {
    await page.goto("/login");
    await page.getByLabel("Student ID").fill(id);
    await page.getByLabel("Password", { exact: true }).fill("rate them all 1");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/forms$/);
  }

  test("answers given offline reach the server once back online", async ({ page, context }) => {
    test.setTimeout(120_000);
    await signIn(page, offlineId);
    await page.getByRole("link", { name: "Continue: E2E 101" }).click();
    await expect(page.getByText("Step 1 of 4 · Part I")).toBeVisible();

    await context.setOffline(true);
    const radios = page.getByRole("radiogroup");
    for (let i = 0; i < 10; i++) await radios.nth(i).getByRole("radio").nth(1).click();
    await expect(page.getByText("10 of 10 rated")).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "On this phone" })).toBeVisible();
    await page.getByRole("navigation", { name: "Parts" }).getByRole("button", { name: "Review" }).click();
    await expect(page.getByRole("button", { name: "Submit" })).toBeDisabled();
    await expect(page.getByText(/You're offline\. Submitting needs a connection/)).toBeVisible();

    await context.setOffline(false);
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible({ timeout: 30_000 });
    const saved = rows(
      await sb()
        .from("answers")
        .select("item_no, score, responses!inner(enrolments!inner(student_id))")
        .eq("responses.enrolments.student_id", ids.offline!),
    ) as { item_no: number; score: number }[];
    expect(saved.map((a) => a.item_no).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(saved.every((a) => a.score === 4)).toBe(true);

    // Reopened, the form resumes at the first unfinished part and still has Part I's answers;
    // logging out clears this phone's copy.
    await page.reload();
    await expect(page.getByText("Step 2 of 4 · Part II")).toBeVisible();
    await page.getByRole("navigation", { name: "Parts" }).getByRole("button", { name: "Management" }).click();
    await expect(page.getByText("10 of 10 rated")).toBeVisible();
    await page.goto("/profile");
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    const left = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const req = indexedDB.open("leaf");
          req.onsuccess = () => {
            const count = req.result.transaction("drafts", "readonly").objectStore("drafts").count();
            count.onsuccess = () => resolve(count.result);
          };
        }),
    );
    expect(left).toBe(0);
  });

  test("rate one class end to end", async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, studentId);
    await expect(page.getByText("0 of 1 forms done")).toBeVisible();

    // No receipt, Print or PDF until every form is submitted, even by typing the PDF's address.
    await page.goto("/receipt");
    await expect(page.getByRole("heading", { name: "Not complete yet" })).toBeVisible();
    await expect(page.getByText("0 of 1 forms submitted")).toBeVisible();
    await expect(page.getByRole("button", { name: "Print" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Download PDF" })).toHaveCount(0);
    const early = await page.request.get("/receipt/pdf", { maxRedirects: 0 });
    expect(early.status()).toBe(307);
    expect(early.headers().location).toMatch(/\/receipt$/);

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

    // Answers and the comment survive a reload (autosaved). "Saved" already shows from the answers, so wait
    // for the comment itself to reach the server (it is sent after a pause in typing).
    await expect
      .poll(
        async () =>
          (
            ok(
              await sb()
                .from("comments")
                .select("body, responses!inner(enrolments!inner(student_id))")
                .eq("responses.enrolments.student_id", ids.student!),
            ) as { body: string }[]
          )[0]?.body ?? null,
        { timeout: 15_000 },
      )
      .toBe("Clear and patient.");
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
    await page.reload();
    await expect(page.getByText("Step 4 of 4 · Review")).toBeVisible();
    await expect(page.getByLabel(/Comments or suggestions/)).toHaveValue("Clear and patient.");

    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(page).toHaveURL(/\/done$/);
    await expect(page.getByRole("heading", { name: "All done. Thank you!" })).toBeVisible();
    await expect(page.getByText("Your receipt is ready on your phone.")).toBeVisible();
    await expect(page.getByText(/\d\.\d\d/)).toHaveCount(0); // never a score

    // Every form submitted: the receipt, with its code, Print and the PDF.
    await page.getByRole("link", { name: "View my receipt" }).click();
    await expect(page.getByRole("heading", { name: "Evaluation complete" })).toBeVisible();
    await expect(page.getByText("1 of 1 forms submitted")).toBeVisible();
    await expect(page.getByLabel("Receipt code")).toHaveText(/^LEAF-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    await expect(page.getByRole("button", { name: "Print" })).toBeVisible();
    await expect(page.getByText(/\d\.\d\d/)).toHaveCount(0);
    const pdf = await page.request.get("/receipt/pdf", { maxRedirects: 0 });
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect(pdf.headers()["content-disposition"]).toContain(`LEAF-receipt-${studentId}-`);

    // The bell: a dot for the new "receipt ready" message; reading it clears the dot.
    await page.goto("/forms");
    await page.getByRole("link", { name: /^Notifications, \d+ new$/ }).click();
    await expect(page).toHaveURL(/\/notifications$/);
    await expect(page.getByRole("heading", { name: "Phone reminders" })).toBeVisible();
    await expect(page.getByText("Your receipt is ready")).toBeVisible();
    await expect(page.getByText(/\d\.\d\d/)).toHaveCount(0);
    await expect
      .poll(async () => {
        await page.goto("/forms");
        return page.getByRole("link", { name: /^Notifications/ }).getAttribute("aria-label");
      })
      .toBe("Notifications");

    await page.goto("/forms");
    await expect(page.getByText("Your form is done. Thank you!")).toBeVisible();
  });
});
