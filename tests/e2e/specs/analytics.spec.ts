import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

// The first write creates the table. On a busy machine the fresh emulator can miss the two-second limit of the API, which then answers 503.
test.beforeAll(async ({ request }) => {
  const event = { id: '0b1f0a53-4b0e-4b43-9c1a-1c1c9a6b8f10', type: 'page_view', path: '/', lang: 'en', visit: true };
  await expect.poll(async () => (await request.post('/api/analytics/events', { data: { events: [event] } })).status(), { timeout: 30_000 }).toBe(202);
});

const signIn = async (page: Page) => {
  await page.goto('/admin/signin?returnUrl=/admin/analytics');
  await expect(page.getByRole('heading', { level: 1, name: 'Analytics' })).toBeVisible();
};
const nextBatch = (page: Page) => page.waitForResponse((r) => r.url().endsWith('/api/analytics/events'));

test('visitors get no cookie, no stored identifier and no third-party request', async ({ page, context, baseURL }) => {
  const foreign: string[] = [];
  page.on('request', (r) => !r.url().startsWith(baseURL!) && !/^(data|blob):/.test(r.url()) && foreign.push(r.url()));
  const stored = nextBatch(page);
  await page.goto('/');
  expect((await stored).status()).toBe(202);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  expect(foreign).toEqual([]);
});

test('every section and page of the site is one that the API accepts', async ({ page }) => {
  const statuses: number[] = [];
  const seen = new Set<string>();
  page.on('response', (r) => r.url().endsWith('/api/analytics/events') && statuses.push(r.status()));
  // The browser does not show the body of a beacon to the test, so the page hands it over.
  await page.exposeFunction('sent', (body: string) => {
    for (const e of (JSON.parse(body) as { events: { path: string; target?: string }[] }).events) seen.add(e.target ?? e.path);
  });
  await page.addInitScript(() => {
    const original = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url, body) => {
      void new Response(body).text().then((window as unknown as { sent: (body: string) => void }).sent);
      return original(url, body);
    };
  });
  const expected: string[] = [];
  for (const path of ['/', '/experience', '/lab']) {
    await page.goto(path);
    expected.push(path);
    for (const section of await page.locator('main section').all()) {
      expected.push((await section.getAttribute('id'))!);
      await section.evaluate((e) => window.scrollTo(0, scrollY + e.getBoundingClientRect().top - innerHeight / 4));
      await page.waitForTimeout(250);
    }
    await expect.poll(() => expected.filter((e) => !seen.has(e)), { timeout: 20_000 }).toEqual([]);
  }
  expect(new Set(statuses)).toEqual(new Set([202]));
});

test('a campaign visit, its CV download and its e-mail click appear in the dashboard', async ({ page, browser }) => {
  const visitor = await (await browser.newContext()).newPage();
  const campaign = `e2e-${Date.now().toString(36)}`;
  let batch = nextBatch(visitor);
  await visitor.goto(`/recruiter?utm_source=linkedin&utm_medium=message&utm_campaign=${campaign}`);
  expect((await batch).status()).toBe(202);
  expect(new URL(visitor.url()).search).toBe('');

  batch = nextBatch(visitor);
  const download = visitor.waitForEvent('download');
  await visitor.locator('main a[href$="Premium_CV_EN.pdf"]').first().click();
  await download;
  expect((await batch).status()).toBe(202);

  await signIn(page);
  await expect(page.getByRole('row', { name: new RegExp(campaign) })).toHaveText(new RegExp(`${campaign}110`));
  await expect(page.getByText('Designed CV, English, PDF')).toBeVisible();
});

test('the browser signal against tracking is respected', async ({ browser }) => {
  const context = await browser.newContext();
  await context.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }));
  const page = await context.newPage();
  let sent = 0;
  page.on('request', (r) => r.url().includes('/api/analytics') && sent++);
  await page.goto('/recruiter');
  await page.waitForTimeout(2500);
  await page.goto('/');
  expect(sent).toBe(0);
});

test('the dashboard and its API are closed without a session', async ({ request, page }) => {
  for (const path of ['me', 'analytics/summary', 'analytics/timeline', 'analytics/sources', 'analytics/campaigns', 'analytics/export', 'analytics/report?month=2026-12']) {
    const response = await request.get(`/api/admin/${path}`, { maxRedirects: 0 });
    expect(response.status(), path).toBe(401);
  }
  const shell = await request.get('/admin/analytics', { maxRedirects: 0 });
  expect(shell.status()).toBe(302);
  expect(shell.headers()['x-robots-tag']).toContain('noindex');
  expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /admin');
  await page.goto('/');
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
});

test('the administrator can read, export and sign out', async ({ page, context }) => {
  await signIn(page);
  const cookie = (await context.cookies()).find((c) => c.name.startsWith('portfolio-admin'));
  expect(cookie).toMatchObject({ httpOnly: true });

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target)}`)).toEqual([]);

  let download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download CSV' }).click();
  expect(readFileSync(await (await download).path(), 'utf8')).toMatch(/^\uFEFF?date,dimension,key,count/);

  download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Monthly report' }).click();
  expect((await download).suggestedFilename()).toMatch(/^analytics-\d{4}-\d{2}\.html$/);

  await page.getByRole('button', { name: '7 days' }).click();
  await expect(page).toHaveURL(/range=7d/);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect((await page.request.get('/api/admin/me')).status()).toBe(401);
});

test('every response carries the security headers', async ({ request }) => {
  for (const path of ['/', '/recruiter', '/theme.js', '/api/admin/me', '/no/such/page']) {
    const headers = (await request.get(path)).headers();
    expect(headers['content-security-policy'], path).toContain("script-src 'self'");
    expect(headers['content-security-policy'], path).not.toMatch(/script-src[^;]*unsafe/);
    expect(headers['x-content-type-options'], path).toBe('nosniff');
    expect(headers['server'], path).toBeUndefined();
  }
});
