import { expect, test } from "@playwright/test";

test("harbor compares defenses, inspects properties and replays the surge", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/harbor");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const counters = page.locator("main strong");
  await button("Peak").click();
  await button("Open all").click();
  await expect(counters.nth(3)).toHaveText("$0");
  const flooded = Number(await counters.nth(1).innerText());
  await button("Protect all").click();
  await expect(counters.nth(3)).not.toHaveText("$0");
  expect(Number(await counters.nth(1).innerText())).toBeLessThan(flooded);
  await page.getByLabel("Grid district").selectOption("North Quay");
  await page.getByLabel("Flooded only").check();
  const row = page.locator("tbody tr").first();
  await expect(row).toContainText("North Quay");
  const policy = row.getByRole("button", { name: /HB-/ }).first();
  const id = await policy.innerText();
  await policy.click();
  await expect(page.locator("aside")).toContainText(id);
  await button("Reset view").click();
  await expect(page.locator("aside")).toContainText("Property inspector");
  await button("Rewind").click();
  await expect(counters.nth(1)).toHaveText("0");
  await page.getByLabel("Speed").selectOption("4");
  await button("Play").click();
  await expect(counters.nth(1)).not.toHaveText("0", { timeout: 12000 });
  await button("Pause").click();
  await page.setViewportSize({ width: 390, height: 850 });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  expect(errors).toEqual([]);
});
