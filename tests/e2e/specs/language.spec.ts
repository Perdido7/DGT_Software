import { expect, test, type Page } from '@playwright/test';

async function languageLink(page: Page) {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  return page.getByRole('link', { name: /polski/i }).first();
}
const headings = (page: Page) => page.locator('main h2').allTextContents();

test('the language changes in place: no page load, the same text on the screen', async ({ page }) => {
  await page.goto('/');
  await page.locator('#practice').evaluate((e) => window.scrollTo(0, scrollY + e.getBoundingClientRect().top - 100));
  await page.evaluate(() => Object.assign(window, { sameDocument: true }));
  const english = await headings(page);

  await (await languageLink(page)).click();
  await expect(page).toHaveURL(/\/pl$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
  await expect(page.locator('#practice h2')).toHaveText('Jak pracuję');
  await expect(page.locator('#practice h2')).toBeInViewport();
  expect(await page.evaluate(() => 'sameDocument' in window)).toBe(true);
  expect(await headings(page)).toHaveLength(english.length);

  await page.goBack();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#practice h2')).toHaveText('How I work');
});

test('a page brings one language, and the other one arrives when the switch is pointed at', async ({ page, isMobile }) => {
  test.skip(isMobile, 'There is no pointer that hovers.');
  const files: string[] = [];
  page.on('request', (r) => /\.json$/.test(r.url()) && files.push(new URL(r.url()).pathname));
  await page.goto('/recruiter');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.waitForLoadState('networkidle');
  expect(files).toEqual([expect.stringMatching(/^\/assets\/site\.en-[\w-]+\.json$/)]);

  const link = await languageLink(page);
  const polish = page.waitForResponse((r) => /site\.pl-[\w-]+\.json$/.test(r.url()));
  await link.hover();
  expect((await polish).headers()['cache-control']).toContain('immutable');
  await link.click();
  await expect(page).toHaveURL(/\/pl\/recruiter$/);
  await expect(page.getByRole('heading', { name: 'Pobierz CV' })).toBeVisible();
  expect(files).toHaveLength(2);
});

test('the switch works when the other language cannot be downloaded', async ({ page }) => {
  await page.route(/site\.pl-[\w-]+\.json$/, (route) => route.abort());
  await page.goto('/recruiter');
  await (await languageLink(page)).click();
  await expect(page).toHaveURL(/\/pl\/recruiter$/);
  await expect(page.getByRole('heading', { name: 'Pobierz CV' })).toBeVisible();
});

test('reduced motion changes the language without a transition', async ({ page }) => {
  await page.addInitScript(() => {
    const original = document.startViewTransition?.bind(document);
    document.startViewTransition = ((update: () => Promise<void>) => {
      Object.assign(window, { animated: true });
      return original(update);
    }) as typeof document.startViewTransition;
  });
  const animated = () => page.evaluate(() => 'animated' in window);
  await page.goto('/recruiter');
  await (await languageLink(page)).click();
  await expect(page).toHaveURL(/\/pl\/recruiter$/);
  expect(await animated()).toBe(true);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/recruiter');
  await (await languageLink(page)).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
  expect(await animated()).toBe(false);
});
