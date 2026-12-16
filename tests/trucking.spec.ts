import { test, expect } from "@playwright/test";

test("dispatch, truck loading, map and manifest agree", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/trucking");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const metrics = page.locator("main strong");
  const rig = page.locator("#rig");
  await expect(rig).toContainText("TX-101");
  await button("Optimize routes").click();
  await expect(metrics.last()).toHaveText("$56,550");
  await expect(rig).toContainText("Rerouted");
  await expect(button("Reroute TX-102")).toBeDisabled();
  await button("Pause traffic").click();
  await button("Closure detail").click();
  await button("Load 4").click();
  await expect(rig).toContainText("FT-20004");
  if (await button("Seal trailer").count())
    await button("Seal trailer").click();
  await page.getByLabel("Manifest scope").selectOption("Selected truck");
  await expect(page.locator("tbody tr")).toHaveCount(5);
  await button("FT-20002").click();
  await expect(rig).toContainText("FT-20002");
  await page.getByLabel("Extra-mile budget").press("Home");
  await expect(metrics.last()).toHaveText("$0");
  await button("I-40").click();
  await expect(rig).toContainText("TX-109");
  await button("I-95").click();
  await expect(rig).toContainText("TX-117");
  await page.getByLabel("Closure duration").press("Home");
  await expect(metrics.nth(1)).toHaveText("2");
  await page.setViewportSize({ width: 390, height: 900 });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  expect(errors).toEqual([]);
});
