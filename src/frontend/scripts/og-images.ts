// Creates the link preview images from the live hero. Run it after changing the name, the headline or the board:
//   npm run dev -w src/frontend        (in another terminal)
//   npm run og -w src/frontend
import { join } from 'node:path';
import { chromium } from 'playwright';

const base = process.env.OG_URL ?? 'http://127.0.0.1:5287';
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL ?? 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'dark', reducedMotion: 'reduce' });
for (const [locale, path] of [['en', '/'], ['pl', '/pl']] as const) {
  await page.goto(base + path, { waitUntil: 'networkidle' });
  await page.addStyleTag({
    content: `header, #hero a, #hero > :last-child, #hero [data-slot=dropdown-menu-trigger], #hero button:not([aria-label]) { display: none !important }
      #hero { height: 630px; border: 0 } #hero > .shell { height: 630px; min-height: 0 !important } html { scrollbar-width: none }`,
  });
  await page.evaluate("document.fonts.ready");
  await page.screenshot({ path: join(import.meta.dirname, `../public/og-${locale}.png`) });
}
await browser.close();
