import { PDFDocument, PDFName, PDFString } from 'pdf-lib';
import { chromium, type Browser } from 'playwright';

/** Fixed, so that rebuilding unchanged content produces identical files. */
export const documentDate = new Date('2026-01-01T00:00:00Z');

export interface PdfMeta {
  title: string;
  author: string;
  subject: string;
  lang: string;
  keywords: string[];
}

export async function launchBrowser(): Promise<Browser> {
  try {
    return await chromium.launch({ channel: 'chrome' });
  } catch {
    return chromium.launch();
  }
}

export async function printPdf(browser: Browser, html: string, meta: PdfMeta): Promise<Uint8Array> {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const raw = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  await page.close();

  const pdf = await PDFDocument.load(raw, { updateMetadata: false });
  pdf.setTitle(meta.title, { showInWindowTitleBar: true });
  pdf.setAuthor(meta.author);
  pdf.setSubject(meta.subject);
  pdf.setKeywords(meta.keywords);
  pdf.setCreator(meta.author);
  pdf.setProducer('Chromium');
  pdf.setCreationDate(documentDate);
  pdf.setModificationDate(documentDate);
  pdf.catalog.set(PDFName.of('Lang'), PDFString.of(meta.lang));
  return pdf.save();
}
