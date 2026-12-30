import { createContext, use } from 'react';
import type { Locale, PublicContent } from '@portfolio/content';
import type { PlaygroundText } from '@portfolio/content/playground/en';
import type { Ui } from '@portfolio/content/ui/en';

export interface Bundle {
  locale: Locale;
  content: PublicContent;
  ui: Ui;
  playground: Record<string, PlaygroundText>;
}

/** Each language is a separate chunk, so a visitor downloads only the one being read. */
export async function loadBundle(locale: Locale): Promise<Bundle> {
  const [content, ui, playground] =
    locale === 'pl'
      ? await Promise.all([import('@portfolio/content/pl.json'), import('@portfolio/content/ui/pl'), import('@portfolio/content/playground/pl')])
      : await Promise.all([import('@portfolio/content/en.json'), import('@portfolio/content/ui/en'), import('@portfolio/content/playground/en')]);
  return { locale, content: content.default as unknown as PublicContent, ui: ui.ui, playground: playground.playground };
}

export const BundleContext = createContext<Bundle | null>(null);

export function useBundle() {
  const bundle = use(BundleContext);
  if (!bundle) throw new Error('BundleContext is missing');
  return bundle;
}

export const useUi = () => useBundle().ui;
export const useContent = () => useBundle().content;

export const localeOf = (pathname: string): Locale => (/^\/pl(\/|$)/.test(pathname) ? 'pl' : 'en');
export const withoutLocale = (pathname: string) => pathname.replace(/^\/pl(?=\/|$)/, '').replace(/\/+$/, '') || '/';
export const localize = (locale: Locale, path: string) => {
  if (locale === 'en') return path;
  return path === '/' || path.startsWith('/#') ? `/pl${path.slice(1)}` : `/pl${path}`;
};
export const useHref = () => {
  const { locale } = useBundle();
  return (path: string) => localize(locale, path);
};
