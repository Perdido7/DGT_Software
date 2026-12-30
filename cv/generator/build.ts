// Renders every CV from content/dist into cv/output. With CV_PHONE set, only private copies are written.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { atsDocument } from '../templates/ats.docx.ts';
import { renderAtsHtml } from '../templates/ats.ts';
import { labels } from '../templates/labels.ts';
import { premiumDocument } from '../templates/premium.docx.ts';
import { renderPremiumHtml } from '../templates/premium.html.ts';
import { packDocx } from './docx.ts';
import { fitDensity } from './fit.ts';
import { atsFaces, docxFaces, fontFaceCss, premiumFaces } from './fonts.ts';
import { baseName, loadCv, locales, privateDir, publicDir } from './model.ts';
import { launchBrowser, printPdf } from './pdf.ts';

const phone = process.env.CV_PHONE?.trim() || undefined;
const outDir = phone ? privateDir : publicDir;
mkdirSync(outDir, { recursive: true });

const browser = await launchBrowser();
const archivo = { name: 'Archivo', fallback: 'Arial', ...(await docxFaces()) };
try {
  for (const locale of locales) {
    const cv = loadCv(locale, phone);
    const text = JSON.stringify(cv.content);
    const meta = {
      title: cv.title,
      author: cv.content.profile.identity.fullName,
      subject: labels[locale].subject,
      lang: locale,
      keywords: cv.content.profile.targetRoles,
    };

    const premiumFonts = await fontFaceCss(premiumFaces, text);
    const page = await browser.newPage();
    const density = await fitDensity(page, (d) => renderPremiumHtml(cv, premiumFonts, d));
    await page.close();

    const files = {
      Premium: { html: renderPremiumHtml(cv, premiumFonts, density), docx: await packDocx(premiumDocument(cv), archivo) },
      ATS: { html: renderAtsHtml(cv, await fontFaceCss(atsFaces, text)), docx: await packDocx(atsDocument(cv)) },
    } as const;
    for (const variant of ['Premium', 'ATS'] as const) {
      const base = join(outDir, baseName(variant, locale));
      writeFileSync(`${base}.html`, files[variant].html);
      writeFileSync(`${base}.pdf`, await printPdf(browser, files[variant].html, meta));
      writeFileSync(`${base}.docx`, files[variant].docx);
    }
    console.log(`cv: ${locale} done (white space ${density.map((d) => d.toFixed(2)).join(' / ')})`);
  }
} finally {
  await browser.close();
}
