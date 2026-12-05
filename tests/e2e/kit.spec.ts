import { expect, test } from "@playwright/test";

test("component kit renders both themes", async ({ page }, info) => {
  await page.goto("/dev/kit");
  await expect(page.getByRole("heading", { name: /Student kit/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /SAO kit/ })).toBeVisible();

  // Tokens resolve per theme: same class name, different colour.
  const studentPrimary = await page
    .locator(".theme-student .bg-primary")
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  const saoPrimary = await page
    .locator(".theme-sao .bg-primary")
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(studentPrimary).toBe("rgb(103, 80, 164)"); // #6750A4
  expect(saoPrimary).toBe("rgb(123, 80, 217)"); // #7B50D9

  await page.screenshot({ path: `test-results/kit-${info.project.name}.png`, fullPage: true });
});
