import { createContext, use } from 'react';
import type { Locale } from '@portfolio/content';

import { loadTexts, readyTexts, type Texts } from './texts';

export type Bundle = Texts['site'] & { locale: Locale };

export const BundleContext = createContext<Bundle | null>(null);

export function useBundle() {
  const bundle = use(BundleContext);
  if (!bundle) throw new Error('BundleContext is missing');
  return bundle;
}

export const useUi = () => useBundle().ui;
export const usePlayground = () => {
  const { locale } = useBundle();
  return readyTexts('playground', locale) ?? use(loadTexts('playground', locale));
};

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
