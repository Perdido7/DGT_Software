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
  kind: 'email' | 'phone' | 'linkedin' | 'github' | 'site';
  label: string;
  text: string;
  href: string;
}

export interface Cv {
  locale: Locale;
  content: PublicContent;
  contact: ContactLine[];
  title: string;
}

const displayUrl = (url: string) => url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');

export function loadCv(locale: Locale, phone?: string): Cv {
  const content = JSON.parse(readFileSync(join(cvRoot, `../content/dist/${locale}.json`), 'utf8')) as PublicContent;
  const { contact, identity } = content.profile;
  const l = labels[locale];
  const lines: ContactLine[] = [
    { kind: 'email', label: l.email, text: contact.email, href: `mailto:${contact.email}` },
  ];
  if (phone) lines.push({ kind: 'phone', label: l.phone, text: phone, href: `tel:${phone.replace(/[^+\d]/g, '')}` });
  for (const kind of ['linkedin', 'github', 'site'] as const) {
    const url = contact[kind];
    if (url) lines.push({ kind, label: l[kind], text: displayUrl(url), href: url });
  }
  return { locale, content, contact: lines, title: `${identity.fullName}, ${identity.headline}, ${l.documentTitle}` };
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

export const techSentence = (cv: Cv, ids: string[]) =>
  ids
    .flatMap((id) => techLabels(cv, [id]).map((label) => ({ id, label })))
    .map(({ id, label }, i) => (i > 0 && (commonNouns.has(id) || (cv.locale === 'pl' && polishNouns.has(id))) ? label.charAt(0).toLowerCase() + label.slice(1) : label))
    .join(', ');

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
