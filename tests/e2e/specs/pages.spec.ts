import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const pages = ['/', '/experience', '/lab', '/recruiter', '/privacy', '/work/smartiq-migration', '/work/this-platform', '/pl', '/pl/experience', '/pl/lab', '/pl/recruiter', '/pl/privacy', '/pl/work/retail-planogram'];

/** Collects everything the browser complains about: script errors, failed requests, policy violations. */
function watch(page: Page) {
  const problems: string[] = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('requestfailed', (r) => problems.push(`${r.url()} ${r.failure()?.errorText}`));
  return problems;
}

async function expectAccessible(page: Page) {
  // A colour in the middle of a fade is not a colour that anybody reads.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.effect?.getComputedTiming().endTime === Infinity));
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.failureSummary}`).join(' | ')}`)).toEqual([]);
}

for (const theme of ['dark', 'light'] as const)
  for (const path of pages)
    test(`${path} is accessible, quiet and fits the screen, ${theme}`, async ({ page }) => {
      // Two complete scans of the longest page take about half a minute on a slow machine.
      test.slow(path === '/' || path === '/pl');
      const problems = watch(page);
      await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('lang', path.startsWith('/pl') ? 'pl' : 'en');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

      await expectAccessible(page);
      // Sections below the first screen become interactive when they come near, so both states have to be right.
      const sections = await page.locator('main section').all();
      if (sections.length > 1) {
        for (const section of sections) await section.scrollIntoViewIfNeeded();
        await expectAccessible(page);
      }
      expect(problems).toEqual([]);
    });

test('narrow and wide screens do not scroll sideways', async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/', '/pl', '/pl/experience', '/pl/lab', '/recruiter', '/pl/work/endpoint-security']) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test('an unknown address gives a real 404 page', async ({ page }) => {
  const response = await page.goto('/no/such/page');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the prerendered page is complete', async ({ page }) => {
    await page.goto('/recruiter');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Dawid\s+Jałoszyński/);
    await expect(page.getByRole('link', { name: /@/ })).toBeVisible();
    await page.goto('/pl');
    await expect(page.locator('#roadmap')).toContainText('Link Group');
    await expect(page.locator('#roadmap ol > li')).toHaveCount(8);
    await expect(page.locator('#roadmap svg use:visible').nth(200)).toBeAttached();
    await page.goto('/pl/experience');
    await expect(page.locator('#role-link-group')).toContainText('Hitachi');
  });
});

test('all twelve CV files download', async ({ page, request }) => {
  await page.goto('/recruiter');
  const hrefs = await page.locator('main a[href^="/cv/"]').evaluateAll((links) => [...new Set(links.map((l) => l.getAttribute('href')!))]);
  expect(hrefs).toHaveLength(12);
  const types: Record<string, RegExp> = { pdf: /application\/pdf/, docx: /officedocument/, html: /text\/html/ };
  for (const href of hrefs) {
    const response = await request.get(href);
    expect(response.status(), href).toBe(200);
    expect(response.headers()['content-type'], href).toMatch(types[href.split('.').pop()!]!);
    expect((await response.body()).length, href).toBeGreaterThan(10_000);
  }
  const download = page.waitForEvent('download');
  await page.locator('main a[href$="ATS_CV_PL.pdf"]').first().click();
  expect((await download).suggestedFilename()).toBe('Dawid_Jaloszynski_ATS_CV_PL.pdf');
});
