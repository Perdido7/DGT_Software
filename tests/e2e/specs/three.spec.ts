import { expect, test } from '@playwright/test';

// The software renderer of a test machine is slow, hence the generous limits and `force3d`.
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] } });
test.setTimeout(150_000);

test('3D scenes replace the board and the list, and stay usable without a pointer', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/lab?force3d');
  await expect(page.locator('#model canvas')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('#model svg[viewBox]').filter({ has: page.locator('ellipse') })).toBeHidden({ timeout: 60_000 });
  await page.locator('#model').getByRole('button', { name: /database/i }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#model [aria-live]')).toContainText(/database/i, { timeout: 30_000 });

  await page.locator('#technology').scrollIntoViewIfNeeded();
  await expect(page.locator('#technology canvas')).toBeVisible({ timeout: 60_000 });
  await page.locator('#technology').getByRole('button', { name: 'List', exact: true }).click();
  await expect(page.locator('#technology').getByRole('button', { name: /^Terraform/ })).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});
