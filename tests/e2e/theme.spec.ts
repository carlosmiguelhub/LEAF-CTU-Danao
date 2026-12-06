import { type Page, expect, test } from "@playwright/test";

/** Light and dark mode (src/lib/theme.ts): the system setting, a saved choice, and the switch. */

const background = (page: Page, cls: string) =>
  page.locator(cls).first().evaluate((el) => getComputedStyle(el).backgroundColor);

test.describe("following the system", () => {
  test.use({ colorScheme: "dark" });

  test("a dark phone or PC gets the dark colours with nothing chosen", async ({ page }) => {
    await page.goto("/login");
    expect(await page.evaluate(() => document.documentElement.dataset.theme ?? null)).toBeNull();
    expect(await background(page, ".theme-student")).toBe("rgb(20, 18, 24)"); // #141218
  });
});

test("a saved choice applies before the page shows, on both sides", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "leaf-theme", value: "dark", url: baseURL! }]);
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await background(page, ".theme-student")).toBe("rgb(20, 18, 24)");

  await page.goto("/admin/login");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await background(page, ".theme-sao")).toBe("rgb(15, 18, 22)"); // #0F1216
});

test("a cookie that isn't light or dark is ignored", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "leaf-theme", value: "purple", url: baseURL! }]);
  await page.goto("/login");
  expect(await page.evaluate(() => document.documentElement.dataset.theme ?? null)).toBeNull();
});

test("the switch changes the colours at once and remembers them", async ({ page, context }) => {
  test.skip(!!process.env.E2E_PROD, "the component kit is dev only");
  await page.goto("/dev/kit");
  const light = await background(page, ".theme-sao");

  await page.getByRole("radio", { name: "Dark" }).first().click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await background(page, ".theme-sao")).not.toBe(light);
  expect((await context.cookies()).find((c) => c.name === "leaf-theme")?.value).toBe("dark");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("radio", { name: "Dark" }).first()).toHaveAttribute("aria-checked", "true");

  await page.getByRole("radio", { name: "System" }).first().click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.+/);
  expect((await context.cookies()).find((c) => c.name === "leaf-theme")).toBeUndefined();
  expect(await background(page, ".theme-sao")).toBe(light);
});
