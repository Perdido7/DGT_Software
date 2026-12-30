import type { Locale } from '../../content/schema/index.ts';
import type { ContactLine, Cv } from '../generator/model.ts';
import { labels } from './labels.ts';

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const each = <T>(items: T[], render: (item: T, index: number) => string) => items.map(render).join('\n');

// A number stays with the word it belongs to ("Java 11"), a compound is not split at its hyphen ("trunk-based"),
// and in Polish a one-letter word never ends a line.
const number = String.raw`(?: \d[\w.%]*)?`;
const compound = String.raw`[^\s-]*[\p{L}\d]-[\p{L}\d]\S*`;
const glued: Record<Locale, RegExp> = {
  en: new RegExp(String.raw`(?<!\S)(?:\S+ \d[\w.%]*|${compound})`, 'giu'),
  pl: new RegExp(String.raw`(?<!\S)(?:(?:[aiouwz] )+\S+${number}|\S+ \d[\w.%]*|${compound})`, 'giu'),
};

/** Typographic apostrophe inside words: client’s, pipeline’ów. */
export const curly = (text: string) => text.replace(/(?<=\p{L})'(?=\p{L})/gu, '’');

/** Escapes text and binds words that must not be separated. Uses spans, so copied text keeps ordinary spaces. */
export const bind = (locale: Locale, text: string) =>
  esc(text).replace(glued[locale], (words) => `<span class="nb">${words}</span>`);

export const typeset = (locale: Locale, text: string) => bind(locale, curly(text));

export const contactLink = (c: ContactLine) => `<a href="${esc(c.href)}">${esc(c.text)}</a>`;

export function htmlDocument(cv: Cv, css: string, body: string): string {
  const { identity } = cv.content.profile;
  return `<!doctype html>
<html lang="${cv.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="author" content="${esc(identity.fullName)}">
<meta name="description" content="${esc(`${labels[cv.locale].subject}: ${identity.fullName}, ${identity.headline}`)}">
<title>${esc(cv.title)}</title>
<style>
${css}
</style>
</head>
<body>
${body}
</body>
</html>
`;
}
