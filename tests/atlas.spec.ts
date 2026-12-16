import { test, expect } from "@playwright/test";

test("Atlas controls, cargo inspection and diversion capacity", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/atlas");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(page.locator("#atlas-view canvas")).toHaveAttribute(
    "data-mode",
    /3d|flat/,
    { timeout: 20000 },
  );
  await button("Optimize routes").click();
  await expect(page.getByText("3/3 berths")).toBeVisible();
  await expect(button("Divert Pacific Orion")).toBeDisabled();
  await expect(page.locator("main strong").last()).toHaveText("$1.17M");
  await page
    .locator("aside")
    .getByRole("button", { name: /^Pacific Meridian/ })
    .click();
  await expect(page.locator("tbody tr")).toHaveCount(6);
  await expect(page.locator("tbody tr").first()).toContainText("Colombo");
  await button("Inspect cargo").click();
  await button("Cargo bay 2").click();
  await expect(page.locator("#cargo-view")).toContainText("MC-40008");
  await button("Divert Pacific Meridian").click();
  await expect(page.locator("#cargo-view")).toContainText("Singapore");
  await button("Dubai").click();
  await expect(page.getByText("0/3 berths")).toBeVisible();
  await expect(page.locator("main strong").last()).toHaveText("$0");
  await page.getByLabel("Closure days").press("Home");
  await expect(page.locator("tbody tr")).toHaveCount(6);
  await page.setViewportSize({ width: 390, height: 850 });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  expect(errors).toEqual([]);
});
