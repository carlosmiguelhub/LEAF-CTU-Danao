import { existsSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { hashBirthdate, readPepper } from "../../src/lib/auth/birthdate";
import { readStudentSecret } from "../../src/lib/auth/student-session";
import { readDbConfig } from "../../src/lib/db/config";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const db = readDbConfig();
const pepper = readPepper();
const live = db !== null && pepper !== null && readStudentSecret() !== null;

test.skip(({ isMobile }) => !isMobile, "the student side is tested on a phone");

test("signed-out students are sent to sign-in", async ({ page }) => {
  for (const path of ["/forms", "/profile"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
  await expect(page.getByRole("heading", { name: "Sign in to LEAF" })).toBeVisible();
});

test("the privacy notice is public", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Your data in LEAF" })).toBeVisible();
  await expect(page.getByText(/Republic Act 10173/).first()).toBeVisible();
});

test("a class link only pre-fills the section", async ({ page }) => {
  await page.goto("/login?s=BSIT%203A%20Day");
  await expect(page.getByText("BSIT 3A Day")).toBeVisible();
  await expect(page.getByRole("link", { name: "Activate your account" })).toHaveAttribute(
    "href",
    "/activate?s=BSIT%203A%20Day",
  );
  await page.goto("/login?s=%3Cscript%3E");
  await expect(page.getByText("Rate your instructors for this semester.")).toBeVisible();
});

test.describe("with the database still a placeholder", () => {
  test.skip(live, "Supabase is configured");

  test("sign-in and activation say so and can't be submitted", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText(/Sign-in isn't available yet/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeDisabled();
    await page.goto("/activate");
    await expect(page.getByText("Step 1 of 2")).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Birth month" })).toBeDisabled();
    await page.goto("/activate/confirm");
    await expect(page).toHaveURL(/\/activate\?expired=1$/);
  });
});

test.describe("with a real Supabase", () => {
  test.skip(!live, "needs Supabase, BIRTHDATE_PEPPER and STUDENT_SESSION_SECRET (see docs/PROGRESS.md)");
  test.describe.configure({ mode: "serial" });

  const admin = () => createClient(db!.url, db!.serviceRoleKey, { auth: { persistSession: false } });
  const studentId = String(9_000_000 + Math.floor(Math.random() * 999_999)).slice(0, 7);

  test.beforeAll(async () => {
    // "Import" a test student the way the students import stores one: birthdate as an HMAC only.
    const college = await admin().from("colleges").select("id").eq("code", "COT").single();
    if (college.error) throw college.error;
    const { error } = await admin()
      .from("students")
      .insert({
        student_id: studentId,
        last_name: "Tester",
        first_name: "Eva",
        college_id: college.data.id,
        birthdate_hash: hashBirthdate("2005-03-14", pepper!),
      });
    if (error) throw error;
  });

  test.afterAll(async () => {
    await admin().from("students").delete().eq("student_id", studentId);
  });

  async function identity(page: Page, path: string) {
    await page.goto(path);
    await page.getByLabel("Student ID").fill(studentId);
    await page.getByRole("combobox", { name: "Birth month" }).selectOption("3");
    await page.getByRole("combobox", { name: "Birth day" }).selectOption("14");
    await page.getByRole("combobox", { name: "Birth year" }).selectOption("2005");
    await page.getByRole("button", { name: "Continue" }).click();
  }

  async function signIn(page: Page, password: string) {
    await page.goto("/login");
    await page.getByLabel("Student ID").fill(studentId);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
  }

  test("activate, sign out, sign in, forgot password", async ({ page }) => {
    // A wrong birthdate is refused.
    await page.goto("/activate");
    await page.getByLabel("Student ID").fill(studentId);
    await page.getByRole("combobox", { name: "Birth month" }).selectOption("3");
    await page.getByRole("combobox", { name: "Birth day" }).selectOption("15");
    await page.getByRole("combobox", { name: "Birth year" }).selectOption("2005");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText(/don't match our records/)).toBeVisible();

    // Step 1, step 2: consent and a password.
    await identity(page, "/activate");
    await expect(page).toHaveURL(/\/activate\/confirm$/);
    await expect(page.getByText("Tester, Eva")).toBeVisible();
    await page.getByLabel("New password").fill(studentId + "abc");
    await page.getByLabel("Type it again").fill(studentId + "abc");
    await page.getByRole("button", { name: "Activate and sign in" }).click();
    await expect(page.getByText(/tick the box/)).toBeVisible();
    await expect(page.getByText(/Student ID in your password/)).toBeVisible();
    await page.getByLabel("New password").fill("first password 1");
    await page.getByLabel("Type it again").fill("first password 1");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Activate and sign in" }).click();
    await expect(page).toHaveURL(/\/forms$/);
    await expect(page.getByRole("heading", { name: "Hi, Eva" })).toBeVisible();

    // Signed in, the landing page's address goes straight to My Forms.
    await page.goto("/");
    await expect(page).toHaveURL(/\/forms$/);

    // Activating again is refused.
    await page.goto("/profile");
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await identity(page, "/activate");
    await expect(page.getByText(/already activated/)).toBeVisible();

    // Sign in: wrong, then right.
    await signIn(page, "not my password");
    await expect(page.getByText(/Wrong Student ID or password/)).toBeVisible();
    await signIn(page, "first password 1");
    await expect(page).toHaveURL(/\/forms$/);
    const before = await page.context().cookies();
    await page.goto("/profile");
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/); // the logout has reached the server

    // Logging out ends every copy of the session: the old cookie no longer works.
    await page.context().addCookies(before.filter((c) => c.name === "leaf-student"));
    await page.goto("/forms");
    await expect(page).toHaveURL(/\/login$/);

    // Forgot password: same ID + birthdate check, then a new password.
    await identity(page, "/forgot");
    await expect(page).toHaveURL(/\/forgot\/new-password$/);
    await page.getByLabel("New password").fill("second password 2");
    await page.getByLabel("Type it again").fill("second password 2");
    await page.getByRole("button", { name: "Save and sign in" }).click();
    await expect(page).toHaveURL(/\/forms$/);
    await page.goto("/profile");
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/); // else /login sends the still signed-in student back to /forms
    await signIn(page, "first password 1");
    await expect(page.getByText(/Wrong Student ID or password/)).toBeVisible();
    await signIn(page, "second password 2");
    await expect(page).toHaveURL(/\/forms$/);
  });
});
