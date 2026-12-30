import { expect, test, type Page } from '@playwright/test';

const leaves = (page: Page) => page.locator('#roadmap [data-leaves] use').evaluateAll((all) => all.filter((e) => (e as SVGElement).style.display !== 'none').length);
const stages = ['education', 'first-job', 'factories', 'intive-growth', 'intive-senior', 'migration', 'clusters', 'today'];

/** Puts a stage where a reader has it: its text in the middle of the space next to or below the tree. */
const read = (page: Page, stage: string) =>
  page.locator(`#stage-${stage}`).evaluate((e) => {
    const { top, height } = e.getBoundingClientRect();
    window.scrollTo(0, scrollY + top + height - innerHeight * 0.95);
  });

test('the tree stays in view and grows with the story', async ({ page }) => {
  await page.goto('/');
  await page.locator('#roadmap').scrollIntoViewIfNeeded();
  const tree = page.locator('#roadmap').getByRole('img');
  let before = -1;
  for (const stage of stages) {
    await read(page, stage);
    await expect(page.locator(`#stage-${stage} h3`)).toBeInViewport();
    await expect(tree).toBeInViewport({ ratio: 0.6 });
    // Roots carry no leaves, and the first job has only the seedling, which later gives way to the trunk.
    if (stage === 'education') await expect.poll(() => leaves(page)).toBe(0);
    else if (stages.indexOf(stage) > 1) await expect.poll(() => leaves(page)).toBeGreaterThan(before);
    await page.waitForTimeout(700);
    before = await leaves(page);
  }
  expect(before).toBeGreaterThan(250);
});

test('labels on the tree lead to their stage with the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The small drawing has no labels. The stages follow right below it.');
  await page.goto('/');
  await read(page, 'today');
  const label = page.getByRole('navigation', { name: 'Stages of my career' }).getByRole('link', { name: /DSR/ });
  await expect(label).toBeVisible();
  await label.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#stage-factories$/);
  await expect(page.locator('#stage-factories h3')).toBeInViewport();
  await expect(label).toHaveAttribute('aria-current', 'step');
});

test('a stage links to the full description of the role', async ({ page }) => {
  await page.goto('/pl#stage-migration');
  await page.locator('#stage-migration').getByRole('link').click();
  await expect(page).toHaveURL(/\/pl\/experience#role-smart-communications$/);
  await expect(page.locator('#role-smart-communications button')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#role-smart-communications')).toBeInViewport();
});

test('reduced motion shows the whole tree from the start', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#stage-education').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  expect(await leaves(page)).toBeGreaterThan(250);
});

test('the opening section leads down to the roadmap, and the back button up again', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The link is for wide screens. On a phone the text itself shows that the page goes on.');
  // Small enough that the sections below are still waiting for their JavaScript.
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/pl');
  await page.waitForLoadState('networkidle');
  await page.locator('#hero').getByRole('link', { name: 'Zobacz' }).click();
  const top = () => page.locator('#roadmap').evaluate((e) => Math.abs(e.getBoundingClientRect().top));
  await expect.poll(top).toBeLessThan(120);
  await page.waitForTimeout(500);
  expect(await top()).toBeLessThan(120);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(20);
});
