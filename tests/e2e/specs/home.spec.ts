import { expect, test } from '@playwright/test';

test('the system model reacts when a component goes down', async ({ page }) => {
  await page.goto('/lab');
  const model = page.locator('#model');
  await expect(model.getByRole('button', { name: /API gateway/ })).toBeVisible();
  await model.getByRole('button', { name: /worker/i }).click();
  await expect(model.locator('[aria-live]')).toContainText(/worker/i);
  await model.getByRole('button', { name: 'Restore all' }).click();
  await expect(model.getByRole('button', { name: 'Restore all' })).toBeHidden();
});

test('the playground sends an order and shows its trace', async ({ page }) => {
  await page.goto('/#playground');
  await expect(page).toHaveURL(/\/lab#playground$/);
  const lab = page.locator('#playground');
  await lab.getByRole('button', { name: 'Send order' }).click();
  await expect(lab.getByText(/ms in total/)).toBeVisible();
  await expect(lab.getByText(/^Order 1: accepted/)).toBeVisible({ timeout: 15_000 });
  await lab.getByRole('tab', { name: 'Circuit breaker' }).click();
  await expect(lab.getByRole('switch').first()).toBeVisible();
});

test('a role opens with the keyboard and links lead to it', async ({ page }) => {
  await page.goto('/#role-smart-communications');
  await expect(page).toHaveURL(/\/experience#role-smart-communications$/);
  await expect(page.locator('#role-smart-communications')).toBeInViewport();
  await expect(page.locator('#role-smart-communications button')).toHaveAttribute('aria-expanded', 'true');
  const role = page.locator('#experience').getByRole('button', { name: 'Senior Software Engineer, intive', exact: true });
  await role.focus();
  await page.keyboard.press('Enter');
  await expect(role).toHaveAttribute('aria-expanded', 'true');
});

test('the lab is one click away from the projects, and the back button returns to the same place', async ({ page }) => {
  await page.goto('/');
  const open = page.locator('#work').getByRole('link', { name: 'Open the lab' });
  await open.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  await open.click();
  await expect(page.locator('#model').getByRole('button', { name: /API gateway/ })).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.goBack();
  await expect(open).toBeInViewport();
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(150);
});

test('the theme choice survives a reload', async ({ page }) => {
  await page.goto('/');
  const wasDark = await page.locator('html').evaluate((e) => e.classList.contains('dark'));
  await page.getByRole('button', { name: /Switch to (light|dark) theme/ }).first().click();
  await page.reload();
  expect(await page.locator('html').evaluate((e) => e.classList.contains('dark'))).toBe(!wasDark);
});

test.describe('fallbacks', () => {
  test('reduced motion gets no 3D and a technology list', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/lab?force3d');
    await page.locator('#technology').scrollIntoViewIfNeeded();
    await expect(page.locator('#technology').getByRole('button', { name: /^Kubernetes/ })).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
  });

  test('a browser without WebGL shows the same content', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        return type.startsWith('webgl') ? null : (original as Function).call(this, type, ...rest);
      } as typeof original;
    });
    await page.goto('/lab?force3d');
    await page.locator('#technology').scrollIntoViewIfNeeded();
    await page.locator('#technology').getByRole('button', { name: /^Kubernetes/ }).click();
    await expect(page.locator('#technology').getByRole('heading', { name: 'Kubernetes' })).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
  });

  test('the site works while the API is down', async ({ page }) => {
    await page.route('**/api/**', (route) => route.abort());
    await page.goto('/');
    await page.getByRole('button', { name: /download cv/i }).first().click();
    await expect(page.getByRole('menuitem').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await page.goto('/recruiter');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});
