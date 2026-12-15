import { test, expect } from '@playwright/test';

test('dashboard filters rows and restores saved widgets', async ({ page }) => {
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Dashboard', exact: true });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const panel = page.getByRole('region', { name: 'Dashboard builder' });
  const bar = panel.locator('button[aria-pressed]').first();
  const category = (await bar.locator('span').first().innerText()).trim();
  await bar.click();
  await expect(bar).toHaveAttribute('aria-pressed', 'true');
  const cells = page.locator('tbody td[data-field="status"]');
  await expect(cells.first()).toContainText(category);
  expect((await cells.allTextContents()).every((t) => t.includes(category))).toBeTruthy();
  await panel.getByText('Clear filters').click();
  await expect(bar).toHaveAttribute('aria-pressed', 'false');
  await panel.getByLabel('Widget type').selectOption('Trend');
  await panel.getByText('+ Add widget').click();
  await panel.getByTitle('Resize widget').last().click();
  await panel.getByText('Save layout').click();
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(panel.locator('article')).toHaveCount(4);
  await expect(panel.locator('article').last()).toHaveClass(/col-span-2/);
  await expect(panel.locator('polyline')).toHaveCount(1);
});
