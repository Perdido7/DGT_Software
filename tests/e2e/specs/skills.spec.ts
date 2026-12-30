import { expect, test, type Page } from '@playwright/test';

for (const path of ['/', '/pl']) {
  test(`the title of every leaf on ${path} fits on its leaf`, async ({ page, isMobile }) => {
    for (const width of isMobile ? [320, 390] : [820, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const outside = await page.locator('#skills h3').evaluateAll((titles) =>
        titles.flatMap((title) => {
          const blade = title.querySelector<SVGPathElement>('[data-blade]')!;
          const toLeaf = blade.getScreenCTM()!.inverse();
          const range = document.createRange();
          range.selectNodeContents(title.querySelector('span')!);
          // The line boxes are higher than the letters.
          const corners = [...range.getClientRects()].flatMap((r) => [r.left, r.right].flatMap((x) => [r.top + 6, r.bottom - 6].map((y) => new DOMPoint(x, y))));
          return corners.every((corner) => blade.isPointInFill(corner.matrixTransform(toLeaf))) ? [] : [title.textContent];
        }),
      );
      expect(outside, `at ${width} px`).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  });
}

for (const theme of ['dark', 'light'] as const) {
  // axe cannot judge text on a drawing.
  test(`the titles on the leaves have enough contrast, ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
    await page.goto('/');
    const ratios = await page.locator('#skills h3').first().evaluate((title) => {
      const pen = document.createElement('canvas').getContext('2d')!;
      const luminance = (color: string) => {
        pen.fillStyle = color;
        pen.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const text = luminance(getComputedStyle(title.querySelector('span')!).color);
      return [...title.querySelectorAll('[data-blade], [data-blade] + path')].map((part) => (text + 0.05) / (luminance(getComputedStyle(part).fill) + 0.05));
    });
    expect(ratios).toHaveLength(2);
    expect(Math.min(...ratios)).toBeGreaterThan(4.5);
  });
}

test('the first screen names the main skills', async ({ page, isMobile }) => {
  await page.setViewportSize(isMobile ? { width: 390, height: 844 } : { width: 1280, height: 800 });
  await page.goto('/pl');
  for (const text of ['.NET', 'Kubernetesie', 'Terraform', 'GitHub Actions', 'React']) {
    await expect(page.locator('#hero p', { hasText: text }).first()).toBeInViewport({ ratio: 1 });
  }
});

test('every twig shows as many grown leaflets as its text says', async ({ page }) => {
  await page.goto('/');
  const wrong = await page.locator('#skills li:not(:has(h3))').evaluateAll((lines) =>
    lines.flatMap((line) => {
      const twig = document.querySelector(line.querySelector('use')!.getAttribute('href')!)!;
      const said = Number(/level (\d) of 5/.exec(line.textContent!)![1]);
      const [grown, buds] = [twig.querySelectorAll('[fill="var(--leaflet)"]').length, twig.querySelectorAll('[stroke="var(--bud)"]').length];
      return grown === said && grown + buds === 5 ? [] : [line.textContent];
    }),
  );
  expect(wrong).toEqual([]);
});

test.describe('the owl', () => {
  const states = (page: Page) => page.locator('[data-owl]').evaluate((owl) => [...new Set(owl.getAnimations({ subtree: true }).map((a) => a.playState))]);

  test('covers no text and stays on the page at every width', async ({ page, isMobile }) => {
    for (const width of isMobile ? [320, 390, 430] : [820, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const path of ['/', '/pl']) {
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);
        const { covered, left, right } = await page.locator('#skills').evaluate((section) => {
          const owl = section.querySelector('[data-owl]')!.getBoundingClientRect();
          const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
          const covered: string[] = [];
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const range = document.createRange();
            range.selectNodeContents(node);
            for (const r of range.getClientRects()) if (r.right > owl.left && r.left < owl.right && r.bottom > owl.top && r.top < owl.bottom) covered.push(node.textContent!);
          }
          return { covered, left: owl.left, right: owl.right };
        });
        expect(covered, `${path} at ${width} px`).toEqual([]);
        expect(left).toBeGreaterThan(0);
        expect(right).toBeLessThan(width);
      }
    }
  });

  test('blinks only while it is on the screen', async ({ page }) => {
    await page.goto('/');
    await expect.poll(() => states(page)).toEqual(['paused']);
    await page.locator('[data-owl]').scrollIntoViewIfNeeded();
    await expect.poll(() => states(page)).toEqual(['running']);
    const lid = page.locator('.owl-lid').first();
    const height = () => lid.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).f);
    expect(await height()).toBeLessThan(-15);
    await page.locator('[data-owl]').evaluate((owl) => owl.getAnimations({ subtree: true }).forEach((a) => { a.currentTime = 27_000 * 0.08; a.pause(); }));
    expect(await height()).toBe(0);
    await page.reload();
    await page.locator('#contact').scrollIntoViewIfNeeded();
    await expect.poll(() => states(page)).toEqual(['paused']);
  });

  test('keeps still with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator('[data-owl]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    expect(await states(page)).toEqual([]);
  });
});

test('the skills lead to the technology map', async ({ page }) => {
  await page.goto('/pl');
  const link = page.locator('#skills').getByRole('link');
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/pl\/lab#technology$/);
  await expect(page.locator('#technology')).toBeInViewport();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the skills are complete', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#skills h3')).toHaveCount(8);
    await expect(page.locator('#skills li', { hasText: '.NET, level 4 of 5' }).last()).toBeVisible();
    await expect(page.locator('#skills li', { hasText: 'React, level 3 of 5' }).last()).toBeVisible();
    await expect(page.locator('[data-owl]')).toBeVisible();
    await expect(page.locator('#skills h3', { hasText: 'DevOps' })).toBeVisible();
  });
});
