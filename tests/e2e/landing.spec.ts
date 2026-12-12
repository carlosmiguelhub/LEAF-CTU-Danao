import { expect, test } from "@playwright/test";

/** The public landing page at / (docs/plans/landing-page.md), on a phone and on a desktop. Reads only. */

test("a visitor sees what LEAF is and can sign in, activate or go to the SAO side", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Your voice shapes better teaching." })).toBeVisible();

  // Both doors say who they are for; a bare "Sign in" doesn't.
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "Student sign in" }).first()).toHaveAttribute("href", "/login");
  await expect(main.getByRole("link", { name: "SAO sign in" }).first()).toHaveAttribute("href", "/admin/login");
  await expect(main.getByRole("link", { name: "Activate your account" }).first()).toHaveAttribute("href", "/activate");
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toHaveCount(0);

  // What LEAF is and what's in it, without an account.
  for (const name of ["What is LEAF?", "See it before you sign in", "Features for students", "Features for the SAO"])
    await expect(main.getByRole("heading", { name })).toBeVisible();
  await expect(main.getByRole("img", { name: /^Sample/ })).toHaveCount(3);
  await expect(page.getByText(/anonym/i)).toHaveCount(0);

  // Nothing scrolls sideways, down to a small phone.
  for (const width of [page.viewportSize()!.width, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
  }
});

test("the questions open one at a time", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(/You don't register/)).toBeVisible();
  await page.getByText("Can I change my answers after I submit?").click();
  await expect(page.getByText(/A submitted form is locked/)).toBeVisible();
  await expect(page.getByText(/You don't register/)).toBeHidden();
});

test("the privacy notice and Report a Problem lead back to the landing page", async ({ page }) => {
  test.setTimeout(60_000);
  for (const name of ["Privacy notice", "Report a Problem"]) {
    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name }).click();
    await page.getByRole("link", { name: "Back" }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Your voice shapes better teaching." })).toBeVisible({
      timeout: 20_000, // the dev server is slow with several browsers at once
    });
  }
});

test("on a phone: the menu, and a Student sign in bar after the hero", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Menu" });
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(menu.getByRole("link", { name: "SAO sign in" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Student sign in" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  // The bar is the last one on the page, hidden until the hero's buttons are gone.
  const bar = page.locator("div.fixed").getByRole("link", { name: "Student sign in" });
  await expect(bar).toHaveCount(0);
  await page.getByRole("heading", { name: "Features for students" }).scrollIntoViewIfNeeded();
  await expect(bar).toBeInViewport();
});
