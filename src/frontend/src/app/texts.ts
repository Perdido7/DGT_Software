import type { Locale, PublicContent } from '@portfolio/content';
import { compile, type Playground } from '@portfolio/content/messages';
import type { Ui } from '@portfolio/content/ui';
import playgroundEn from '@portfolio/content/playground.en.json?url';
import playgroundPl from '@portfolio/content/playground.pl.json?url';
import siteEn from '@portfolio/content/site.en.json?url';
import sitePl from '@portfolio/content/site.pl.json?url';

export interface Texts {
  site: { content: PublicContent; ui: Ui };
  playground: Playground;
}
export type TextName = keyof Texts;

/** Hashed files next to the scripts, so browsers keep them until their content changes. */
const urls: Record<TextName, Record<Locale, string>> = {
  site: { en: siteEn, pl: sitePl },
  playground: { en: playgroundEn, pl: playgroundPl },
};

const ready = new Map<string, unknown>();
const loading = new Map<string, Promise<unknown>>();

/** Makes a downloaded file usable. Prerendering and tests call it with files they read themselves. */
export function provideTexts<N extends TextName>(name: N, locale: Locale, json: unknown): Texts[N] {
  const { content, ui } = json as { content: PublicContent; ui: unknown };
  // Only interface texts are templates. A brace in the content is just a brace.
  const texts = name === 'site' ? { content, ui: compile<Ui>(ui, locale) } : compile<Playground>(json, locale);
  ready.set(`${name}.${locale}`, texts);
  return texts as Texts[N];
}

export const readyTexts = <N extends TextName>(name: N, locale: Locale) => ready.get(`${name}.${locale}`) as Texts[N] | undefined;

export function loadTexts<N extends TextName>(name: N, locale: Locale): Promise<Texts[N]> {
  const key = `${name}.${locale}`;
  let promise = loading.get(key);
  if (!promise) {
    const texts = readyTexts(name, locale);
    promise = texts ? Promise.resolve(texts) : download(name, locale);
    loading.set(key, promise);
    // A failed download must not be remembered, or the language could never be switched again.
    promise.catch(() => loading.delete(key));
  }
  return promise as Promise<Texts[N]>;
}

async function download(name: TextName, locale: Locale) {
  const response = await fetch(urls[name][locale]);
  if (!response.ok) throw new Error(`${name}.${locale}: ${response.status}`);
  return provideTexts(name, locale, await response.json());
}

/** Files a page cannot be shown without. */
export const textsFor = (path: string): TextName[] => (path === '/lab' ? ['site', 'playground'] : ['site']);
export const textUrls = (path: string, locale: Locale) => textsFor(path).map((name) => urls[name][locale]);
export const loadTextsFor = (path: string, locale: Locale) => Promise.all(textsFor(path).map((name) => loadTexts(name, locale)));
