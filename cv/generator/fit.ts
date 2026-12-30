import type { Page } from 'playwright';
import { page as sheet, type Density } from '../templates/premium.css.ts';

const mm = 96 / 25.4;
const available = sheet.height - sheet.top - sheet.bottom - 1;
export const densityRange = { min: 0.75, max: 1.45 };

/** Height in mm of the content composed for page one and page two, laid out at the printed width. */
async function measure(page: Page, html: string): Promise<[number, number]> {
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: Math.round((sheet.width - 2 * sheet.side) * mm), height: 1200 });
  await page.setContent(html, { waitUntil: 'load' });
  const px = await page.evaluate(async () => {
    await document.fonts.ready;
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const firstPage = [...document.querySelectorAll('.entry:not(.p2)')].at(-1)!.getBoundingClientRect();
    return [firstPage.bottom - box('.sheet').top, box('.consent').bottom - box('.turn').top] as [number, number];
  });
  return [px[0] / mm, px[1] / mm];
}

/** Line breaks do not depend on density, so height is linear in it and two measurements give the exact fit. */
export async function fitDensity(page: Page, render: (density: Density) => string): Promise<Density> {
  const [a1, a2] = await measure(page, render([1, 1]));
  const [b1, b2] = await measure(page, render([2, 2]));
  const solve = (one: number, two: number, name: string) => {
    const value = 1 + (available - one) / (two - one);
    if (value < densityRange.min) throw new Error(`${name} page is too full (density ${value.toFixed(2)}); shorten the selection`);
    return Math.min(value, densityRange.max);
  };
  return [solve(a1, b1, 'first'), solve(a2, b2, 'second')];
}
