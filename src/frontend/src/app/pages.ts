import type { Bundle } from './bundle';
import { localize } from './bundle';
import { textUrls } from './texts';
import { heroPortraitSizes, portraitAvif } from '@/lib/portrait';

/** Set at build time from VITE_SITE_URL. Without it, absolute URLs (canonical, sitemap, Open Graph) are left out. */
export const siteUrl = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '');

export interface PageMeta {
  title: string;
  description: string;
  /** Language-neutral path. */
  path: string;
  index: boolean;
  jsonLd?: object;
}

export const publicPaths = (bundle: Bundle) => ['/', '/experience', '/lab', '/recruiter', '/privacy', ...bundle.content.projects.map((p) => `/work/${p.id}`)];

export function metaFor(path: string, { ui, content, locale }: Bundle): PageMeta {
  const { profile } = content;
  if (path === '/' || path === '/recruiter') {
    const person = {
      '@type': 'Person',
      name: profile.identity.fullName,
      jobTitle: profile.identity.headline,
      description: profile.valueProposition,
      email: `mailto:${profile.contact.email}`,
      knowsAbout: content.technologies.items.filter((t) => t.evidence === 'commercial').map((t) => t.label),
      alumniOf: [...new Set(profile.education.map((e) => e.school))].map((name) => ({ '@type': 'CollegeOrUniversity', name })),
      sameAs: [profile.contact.linkedin, profile.contact.github].filter(Boolean),
      ...(siteUrl && { url: siteUrl }),
    };
    return {
      title: path === '/' ? ui.meta.homeTitle : ui.meta.recruiterTitle,
      description: path === '/' ? ui.meta.homeDescription : ui.meta.recruiterDescription,
      path,
      index: true,
      jsonLd: { '@context': 'https://schema.org', '@type': 'ProfilePage', inLanguage: locale, mainEntity: person },
    };
  }
  if (path === '/experience') return { title: ui.meta.experienceTitle, description: ui.meta.experienceDescription, path, index: true };
  if (path === '/lab') return { title: ui.meta.labTitle, description: ui.meta.labDescription, path, index: true };
  if (path === '/privacy') return { title: ui.meta.privacyTitle, description: ui.meta.privacyDescription, path, index: true };
  const project = content.projects.find((p) => path === `/work/${p.id}`);
  if (project) return { title: ui.meta.workTitle({ title: project.title }), description: project.teaser, path, index: true };
  return { title: ui.meta.notFoundTitle, description: ui.notFound.text, path, index: false };
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function headHtml(meta: PageMeta, bundle: Bundle) {
  const absolute = (path: string) => `${siteUrl}${path}`;
  const tags = [
    `<title>${escape(meta.title)}</title>`,
    // The script asks for these files only after it has started. Announced here, they arrive together with it.
    ...textUrls(meta.path, bundle.locale).map((url) => `<link rel="preload" href="${url}" as="fetch" type="application/json" crossorigin="anonymous" fetchpriority="low">`),
    // The largest thing on the first screen. Without this it waits behind the scripts on a slow phone.
    ...(meta.path === '/' ? [`<link rel="preload" as="image" type="image/avif" imagesrcset="${portraitAvif}" imagesizes="${heroPortraitSizes}" fetchpriority="high">`] : []),
    `<meta name="description" content="${escape(meta.description)}">`,
    `<meta property="og:type" content="${meta.path.startsWith('/work/') ? 'article' : 'profile'}">`,
    `<meta property="og:title" content="${escape(meta.title)}">`,
    `<meta property="og:description" content="${escape(meta.description)}">`,
    `<meta property="og:locale" content="${bundle.locale === 'pl' ? 'pl_PL' : 'en_US'}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ];
  if (!meta.index) tags.push('<meta name="robots" content="noindex">');
  if (siteUrl && meta.index) {
    tags.push(
      `<link rel="canonical" href="${absolute(localize(bundle.locale, meta.path))}">`,
      `<link rel="alternate" hreflang="en" href="${absolute(meta.path)}">`,
      `<link rel="alternate" hreflang="pl" href="${absolute(localize('pl', meta.path))}">`,
      `<link rel="alternate" hreflang="x-default" href="${absolute(meta.path)}">`,
      `<meta property="og:url" content="${absolute(localize(bundle.locale, meta.path))}">`,
      `<meta property="og:image" content="${absolute(`/og-${bundle.locale}.png`)}">`,
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
    );
  }
  if (meta.jsonLd) tags.push(`<script type="application/ld+json">${JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c')}</script>`);
  return tags.join('\n    ');
}
