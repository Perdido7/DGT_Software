// Opens every generated file again and checks it against the content model.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import JSZip from 'jszip';
import { PDFBool, PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { getDocument, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { Locale } from '../../content/schema/index.ts';
import { atsBlocks } from '../templates/ats.ts';
import { esc } from '../templates/html.ts';
import { labels } from '../templates/labels.ts';
import { page as sheet } from '../templates/premium.css.ts';
import { baseName, formatMonth, formatPeriod, loadCv, locales, privateDir, publicDir, variants, type Cv, type Variant } from './model.ts';

export interface Check {
  name: string;
  ok: boolean;
  detail?: string;
}

const pt = 72 / 25.4;
const phonePattern = /(?<![\d.])(?:\+?48[\s-]?)?\d{3}[\s-]?\d{3}[\s-]?\d{3}(?!\d)/;
const garbage = /\uFFFD|[\uFB00-\uFB06]|\b(?:undefined|null|NaN)\b|\[object/;

/** Comparison ignores white space, bullets and the apostrophe style; everything else has to match exactly. */
export const squash = (s: string) => s.replace(/[\s\u00a0•]/g, '').replace(/’/g, "'");

const check = (name: string, ok: boolean, detail?: string): Check => ({ name, ok, ...(!ok && detail && { detail }) });
const missing = (haystack: string, needles: string[]) => needles.filter((n) => !haystack.includes(squash(n)));

export function textChecks(cv: Cv, variant: Variant, text: string, isPrivate: boolean): Check[] {
  const { profile, positions } = cv.content;
  const l = labels[cv.locale];
  const flat = squash(text);
  const facts = [
    profile.identity.fullName,
    profile.identity.headline,
    profile.contact.email,
    ...positions.flatMap((p) => [p.company, p.role, formatPeriod(cv.locale, p.start, p.end), p.location, p.summary, ...(p.client ? [p.client] : [])]),
    ...positions.slice(0, 4).flatMap((p) => p.engagements.flatMap((e) => [e.name, e.text])),
    ...profile.education.flatMap((e) => [e.degree, e.field, e.school, formatPeriod(cv.locale, e.start, e.end)]),
    ...profile.courses.flatMap((c) => [c.title, formatMonth(cv.locale, c.date)]),
    ...profile.languages.map((x) => x.name),
    ...profile.cooperation,
    profile.gdprConsent,
  ];
  const lost = missing(flat, facts);

  const headings = Object.values(variant === 'ATS' ? l.ats : l.premium).map(squash);
  let from = 0;
  const outOfOrder = headings.filter((h) => {
    const at = flat.indexOf(h, from);
    if (at >= 0) from = at + h.length;
    return at < 0;
  });

  const checks = [
    check('every company, role, date and personal fact is present', lost.length === 0, `missing: ${lost.join(' | ')}`),
    check('section headings are complete and in order', outOfOrder.length === 0, `not found in order: ${outOfOrder.join(', ')}`),
    check('no replacement characters, ligature glyphs or placeholder values', !garbage.test(text), garbage.exec(text)?.[0]),
  ];
  if (!isPrivate) checks.push(check('no phone number', !phonePattern.test(text), 'a phone-like number was found'));
  if (variant === 'ATS') {
    const expected = squash(atsBlocks(cv).flatMap((b) => b.runs.map((r) => r.text)).join(''));
    let i = 0;
    while (i < expected.length && expected[i] === flat[i]) i++;
    checks.push(
      check('extracted text equals the model, in visual order', expected === flat, `differs at "${expected.slice(i, i + 40)}" / "${flat.slice(i, i + 40)}"`),
    );
  }
  return checks;
}

const linkChecks = (cv: Cv, targets: string[], isPrivate: boolean): Check[] => {
  const lost = cv.contact.map((c) => c.href).filter((href) => !targets.some((t) => t.replace(/\/$/, '') === href.replace(/\/$/, '')));
  return [
    check('mailto and profile hyperlinks work', lost.length === 0, `missing: ${lost.join(', ')}`),
    ...(isPrivate ? [] : [check('no tel: link', !targets.some((t) => t.startsWith('tel:')))]),
  ];
};

export async function validatePdf(cv: Cv, variant: Variant, data: Uint8Array, isPrivate = false): Promise<Check[]> {
  const task = getDocument({ data: data.slice(), verbosity: VerbosityLevel.ERRORS });
  const pdf = await task.promise;
  const links: string[] = [];
  const outside: string[] = [];
  const sizes: string[] = [];
  let tiny = Infinity;
  let text = '';
  let fill = 0;
  // Page numbers of the premium version sit in the bottom margin; everything else respects the @page box.
  const side = (variant === 'Premium' ? sheet.side : 17) * pt - 1;
  const edge = 14 * pt - 3;
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const [, , width = 0, height = 0] = page.view;
    if (Math.abs(width - 210 * pt) > 1 || Math.abs(height - 297 * pt) > 1) sizes.push(`${width}x${height}`);
    let lowest = height;
    for (const item of (await page.getTextContent()).items) {
      if (!('str' in item)) continue;
      const pageNumber = variant === 'Premium' && /^\s*\d* ?\/? ?\d*\s*$/.test(item.str) && item.transform[5] < edge;
      if (!pageNumber) text += item.str + (item.hasEOL ? '\n' : '');
      if (!item.str.trim() || pageNumber) continue;
      const [x, y] = [item.transform[4] as number, item.transform[5] as number];
      if (x < side - 1.5 || x + item.width > width - side + 1.5 || y < edge || y + item.height * 0.7 > height - edge) outside.push(item.str);
      lowest = Math.min(lowest, y);
      tiny = Math.min(tiny, item.height);
    }
    fill = (height - edge - lowest) / (height - 2 * edge);
    for (const a of await page.getAnnotations()) if (a.url) links.push(a.url as string);
  }
  const { info } = (await pdf.getMetadata()) as { info: Record<string, string> };
  const outline = await pdf.getOutline();

  const raw = await PDFDocument.load(data, { updateMetadata: false });
  const tagged = raw.catalog.has(PDFName.of('StructTreeRoot')) && raw.catalog.lookup(PDFName.of('MarkInfo'), PDFDict).get(PDFName.of('Marked')) === PDFBool.True;
  const lang = raw.catalog.get(PDFName.of('Lang'))?.toString();
  const dicts = raw.context.enumerateIndirectObjects().flatMap(([, o]) => (o instanceof PDFDict ? [o] : []));
  const ofType = (type: string) => dicts.filter((d) => d.get(PDFName.of('Type')) === PDFName.of(type));
  const descriptors = ofType('FontDescriptor');
  const embedded = descriptors.filter((d) => d.has(PDFName.of('FontFile2')) || d.has(PDFName.of('FontFile3')));
  const type3 = ofType('Font').filter((d) => d.get(PDFName.of('Subtype')) === PDFName.of('Type3'));
  const images = raw.context.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'));
  const described = dicts.some((d) => d.get(PDFName.of('S')) === PDFName.of('Figure') && d.has(PDFName.of('Alt')));
  await task.destroy();

  const pages = pdf.numPages;
  return [
    variant === 'Premium' ? check('exactly 2 pages', pages === 2, `${pages}`) : check('2 or 3 pages', pages === 2 || pages === 3, `${pages}`),
    check('every page is A4', sizes.length === 0, sizes.join(', ')),
    check(`last page is at least ${variant === 'Premium' ? 90 : 60}% full`, fill >= (variant === 'Premium' ? 0.9 : 0.6), `${Math.round(fill * 100)}%`),
    check('nothing is printed outside the margins', outside.length === 0, outside.slice(0, 3).join(' | ')),
    check('no text below 7 pt', tiny >= 7, `${tiny.toFixed(1)} pt`),
    check('all fonts are embedded as outlines', descriptors.length > 0 && embedded.length === descriptors.length && type3.length === 0),
    check('tagged, with outline and document language', tagged && Boolean(outline?.length) && lang === `(${cv.locale})`, `lang ${lang}`),
    variant === 'Premium'
      ? check('one portrait with alternative text', images.length === 1 && described, `${images.length} images`)
      : check('no images', images.length === 0, `${images.length} images`),
    check('title and author metadata', info.Title === cv.title && info.Author === cv.content.profile.identity.fullName, `${info.Title} / ${info.Author}`),
    // Extractors join a word broken at its hyphen ("trunk-/based" becomes "trunkbased") and the keyword is lost.
    check('no line ends inside a hyphenated word', !/\p{L}-\n/u.test(text), /\S+-\n\S+/.exec(text)?.[0]),
    ...linkChecks(cv, links, isPrivate),
    ...textChecks(cv, variant, text, isPrivate),
  ];
}

const decode = (s: string) =>
  s
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

export async function validateDocx(cv: Cv, variant: Variant, data: Uint8Array, isPrivate = false): Promise<Check[]> {
  const zip = await JSZip.loadAsync(data);
  const read = async (name: string) => (await zip.file(name)?.async('string')) ?? '';
  const document = await read('word/document.xml');
  const rels = await read('word/_rels/document.xml.rels');
  const core = await read('docProps/core.xml');
  const text = decode(
    document
      .replace(/<\/w:p>/g, '\n')
      .replace(/<w:tab\/>|<w:br\/>/g, ' ')
      .replace(/<[^>]+>/g, ''),
  );
  const links = [...rels.matchAll(/Type="[^"]*\/hyperlink" Target="([^"]+)"/g)].map((m) => decode(m[1]!));
  const has = (pattern: RegExp) => pattern.test(document);
  const pictures = document.match(/<w:drawing>[\s\S]*?<\/w:drawing>/g) ?? [];
  const portrait = pictures.length === 1 && pictures[0]!.includes('<pic:pic') && pictures[0]!.includes(`descr="${cv.photo.alt}"`);
  return [
    check('no tables', !has(/<w:tbl[ >]/)),
    check('no text boxes or shapes', !has(/<w:txbxContent|<w:pict|<mc:AlternateContent/)),
    variant === 'Premium'
      ? check('one portrait with alternative text', portrait, `${pictures.length} pictures`)
      : check('no images', pictures.length === 0, `${pictures.length} pictures`),
    check('no text in header or footer', !has(/<w:(?:header|footer)Reference/)),
    check('real heading styles', ['Title', 'Heading1', 'Heading2'].every((s) => has(new RegExp(`<w:pStyle w:val="${s}"/>`)))),
    check('real lists', has(/<w:numPr>/)),
    check('title and author metadata', core.includes(cv.title) && core.includes(cv.content.profile.identity.fullName)),
    ...(variant === 'Premium' ? [check('typeface embedded', Boolean(zip.file('word/fonts/font1.odttf') && zip.file('word/fonts/font2.odttf')))] : []),
    ...linkChecks(cv, links, isPrivate),
    ...textChecks(cv, variant, text, isPrivate),
  ];
}

export function validateHtml(cv: Cv, variant: Variant, html: string, isPrivate = false): Check[] {
  const portrait = `<img class="photo" alt="${esc(cv.photo.alt)}" src="data:image/jpeg;base64,${cv.photo.jpeg.toString('base64')}">`;
  const whole = html.replace(/<style>[\s\S]*?<\/style>/, '');
  // The portrait is the only image a CV may have. Any other one counts as a request.
  const markup = variant === 'Premium' ? whole.replace(portrait, '') : whole;
  const css = /<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? '';
  const external = [
    ...[...css.matchAll(/url\((?!data:)[^)]*\)|@import[^;]*/g)].map((m) => m[0]),
    ...[...markup.matchAll(/\s(?:src|srcset|poster|data)="[^"]*"|<(?:script|link|iframe|img|object|embed)\b[^>]*/g)].map((m) => m[0]),
  ];
  const links = [...markup.matchAll(/<a href="([^"]+)"/g)].map((m) => decode(m[1]!));
  const body = decode(markup.replace(/<head>[\s\S]*?<\/head>/, '').replace(/<[^>]+>/g, ''));
  return [
    ...(variant === 'Premium' ? [check('one portrait with alternative text', markup !== whole)] : []),
    check('no external requests', external.length === 0, external.join(', ')),
    check('fonts embedded, A4 print setup', css.includes('font/woff2;base64,') && /@page\{size:A4/.test(css)),
    check('document language', html.includes(`<html lang="${cv.locale}">`)),
    ...linkChecks(cv, links, isPrivate),
    ...textChecks(cv, variant, body.replace('<!doctype html>', ''), isPrivate),
  ];
}

export async function validateAll(dir: string, phone?: string): Promise<{ file: string; checks: Check[] }[]> {
  const results: { file: string; checks: Check[] }[] = [];
  const isPrivate = Boolean(phone);
  for (const locale of locales satisfies Locale[]) {
    const cv = loadCv(locale, phone);
    for (const variant of variants) {
      const name = baseName(variant, locale);
      const read = (ext: string) => readFileSync(join(dir, `${name}.${ext}`));
      results.push({ file: `${name}.pdf`, checks: await validatePdf(cv, variant, new Uint8Array(read('pdf')), isPrivate) });
      results.push({ file: `${name}.docx`, checks: await validateDocx(cv, variant, new Uint8Array(read('docx')), isPrivate) });
      results.push({ file: `${name}.html`, checks: validateHtml(cv, variant, read('html').toString('utf8'), isPrivate) });
    }
  }
  return results;
}

if (import.meta.main) {
  const phone = process.env.CV_PHONE?.trim() || undefined;
  const results = await validateAll(phone ? privateDir : publicDir, phone);
  for (const { file, checks } of results) {
    const failed = checks.filter((c) => !c.ok);
    console.log(`${failed.length ? 'FAIL' : 'ok  '} ${file} (${checks.length - failed.length}/${checks.length})`);
    for (const c of failed) console.log(`       ${c.name}${c.detail ? `: ${c.detail}` : ''}`);
  }
  const all = results.flatMap((r) => r.checks);
  const passed = all.filter((c) => c.ok).length;
  console.log(`cv: ${passed}/${all.length} checks passed in ${results.length} files`);
  if (passed !== all.length) process.exitCode = 1;
}
