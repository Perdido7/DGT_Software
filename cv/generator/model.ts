// Read-only view of the compiled content model, with the few derivations every CV format shares.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locale, Position, PublicContent } from '../../content/schema/index.ts';
import { labels } from '../templates/labels.ts';

export const locales: Locale[] = ['en', 'pl'];
export const variants = ['Premium', 'ATS'] as const;
export type Variant = (typeof variants)[number];

export const cvRoot = join(import.meta.dirname, '..');
export const publicDir = join(cvRoot, 'output');
export const privateDir = join(publicDir, 'private');

export const baseName = (variant: Variant, locale: Locale) => `Dawid_Jaloszynski_${variant}_CV_${locale.toUpperCase()}`;

export interface ContactLine {
  kind: 'email' | 'phone' | 'linkedin' | 'website' | 'github' | 'repository';
  label: string;
  text: string;
  href: string;
}

export interface Cv {
  locale: Locale;
  content: PublicContent;
  contact: ContactLine[];
  title: string;
  /** Only the designed version shows it. The ATS version has no images, so that every parser can read it. */
  photo: Photo;
}

export interface Photo {
  jpeg: Buffer;
  alt: string;
}

/** The portrait is 4:5, so one side is enough to place it. */
export const photoRatio = 5 / 4;

const displayUrl = (url: string) => url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');

export const loadPublicContent = (locale: Locale) =>
  JSON.parse(readFileSync(join(cvRoot, `../content/dist/${locale}.json`), 'utf8')) as PublicContent;

export function loadCv(locale: Locale, phone?: string, content = loadPublicContent(locale)): Cv {
  const { contact, identity } = content.profile;
  const l = labels[locale];
  const lines: ContactLine[] = [
    { kind: 'email', label: l.email, text: contact.email, href: `mailto:${contact.email}` },
  ];
  if (phone) lines.push({ kind: 'phone', label: l.phone, text: phone, href: `tel:${phone.replace(/[^+\d]/g, '')}` });
  for (const kind of ['linkedin', 'website', 'github', 'repository'] as const) {
    const url = contact[kind];
    if (url) lines.push({ kind, label: l[kind], text: displayUrl(url), href: url });
  }
  return {
    locale,
    content,
    contact: lines,
    title: `${identity.fullName}, ${identity.headline}, ${l.documentTitle}`,
    photo: { jpeg: readFileSync(join(cvRoot, '../content/assets/portrait.jpg')), alt: `${identity.fullName}, ${l.photo}` },
  };
}

/** Labels of technologies that may be claimed on a CV: used in a role, or declared by the owner. */
export function techLabels(cv: Cv, ids: string[]): string[] {
  const byId = new Map(cv.content.technologies.items.map((t) => [t.id, t]));
  return ids.flatMap((id) => {
    const t = byId.get(id);
    return t && (t.evidence === 'commercial' || t.evidence === 'declared') ? [t.label] : [];
  });
}

// Labels that are ordinary words, not product names: lower case inside a comma-separated line.
const commonNouns = new Set([
  'microservices', 'soa', 'cloud-native', 'webhooks', 'event-driven', 'trunk-based', 'unit-testing', 'integration-testing',
  'production-support', 'endpoint-security',
]);
// These start with a common noun only in Polish: "architektura MACH", but "MACH architecture".
const polishNouns = new Set(['mach', 'stryker']);

const listed = (cv: Cv, ids: string[]) =>
  ids
    .flatMap((id) => techLabels(cv, [id]).map((label) => ({ id, label })))
    .map(({ id, label }, i) => (i > 0 && (commonNouns.has(id) || (cv.locale === 'pl' && polishNouns.has(id))) ? label.charAt(0).toLowerCase() + label.slice(1) : label))
    .join(', ');

/** One area of skills. What was last used in an older role comes at the end and says so. */
export function techSentence(cv: Cv, ids: string[]): string {
  const earlier = new Set(cv.content.technologies.items.filter((t) => t.usage === 'earlier').map((t) => t.id));
  const [now, before] = [ids.filter((id) => !earlier.has(id)), ids.filter((id) => earlier.has(id))].map((part) => listed(cv, part));
  return [now, before && `${labels[cv.locale].earlier}: ${before}`].filter(Boolean).join('; ');
}

/** What the two pages of the Premium version have room for. */
export const mainTechnologies = (c: Cv['content']['profile']['competencies'][number]) => c.technologies.filter((id) => !c.minor?.includes(id));

export function formatMonth(locale: Locale, value: string): string {
  const [year = '', month = ''] = value.split('-');
  const names = labels[locale].months;
  return names ? `${names[Number(month) - 1]} ${year}` : `${month}.${year}`;
}

export const formatPeriod = (locale: Locale, start: string, end: string | null) =>
  `${formatMonth(locale, start)} – ${end ? formatMonth(locale, end) : labels[locale].present}`;

/** Everything the role says about the work, in the order a reader needs it. */
export const allBullets = (p: Position) => [
  ...p.achievements,
  ...p.architecture,
  ...p.responsibilities,
  ...p.challenges,
  ...p.leadership,
];
