import { test, expect } from '@playwright/test';

test('storm playback, rewind and regional claims agree', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/storm');
  const hour = page.getByLabel('Storm hour');
  const reported = page.locator('main strong').last();
  await expect(page.locator('tbody td').first()).toBeVisible();
  await page.getByLabel('Playback speed').selectOption('4');
  await hour.press('Home');
  await expect(reported).toHaveText('0');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(reported).not.toHaveText('0', { timeout: 12000 });
  await hour.press('End');
  await expect(page.locator('main strong').first()).toHaveText('0');
  await page.getByLabel('Region', { exact: true }).selectOption('MA');
  await page.getByRole('button', { name: 'Reported', exact: true }).click();
  await expect(page.locator('tbody tr').first()).toContainText('MA');
  await expect(page.locator('svg[role="img"] g title')).toHaveCount(Number(await reported.innerText()));
  await hour.press('Home');
  await expect(reported).toHaveText('0');
  expect(errors).toEqual([]);
});
