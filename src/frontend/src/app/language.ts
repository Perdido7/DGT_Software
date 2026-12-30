import { useNavigate, useLocation } from 'react-router';
import type { Locale } from '@portfolio/content';

import { localize, useBundle, withoutLocale } from './bundle';
import { loadTextsFor } from './texts';

let applied: (() => void) | undefined;
/** Called by the application after a language has reached the document. */
export const languageApplied = () => applied?.();

/** The element that the reader is looking at: the last one with an id that starts above the upper third of the screen. */
function readingPosition() {
  const line = window.innerHeight / 3;
  const element = [...document.querySelectorAll('main [id]')].filter((e) => e.getClientRects().length > 0 && e.getBoundingClientRect().top <= line).at(-1);
  if (!element || window.scrollY < 1) return () => {};
  const { id } = element;
  const { top, height } = element.getBoundingClientRect();
  const read = (line - top) / Math.max(1, height);
  return () => {
    const next = document.getElementById(id)?.getBoundingClientRect();
    if (next) window.scrollBy({ top: next.top + read * next.height - line, behavior: 'instant' });
  };
}

/** Changes the language in place: no page load, the same section on the screen, one short cross-fade. */
export function useLanguageSwitch() {
  const { locale } = useBundle();
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const other: Locale = locale === 'en' ? 'pl' : 'en';
  const path = withoutLocale(pathname);
  const href = localize(other, path);

  const prefetch = () => void loadTextsFor(path, other).catch(() => {});
  const change = async () => {
    try {
      await loadTextsFor(path, other);
    } catch {
      // The other language did not arrive. A normal page load has its own copy of the text in the HTML.
      window.location.assign(href);
      return;
    }
    const update = async () => {
      const restore = readingPosition();
      const done = new Promise<void>((resolve) => (applied = resolve));
      void navigate(href + search + hash, { preventScrollReset: true, state: { keepScroll: true } });
      await done;
      restore();
    };
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm || !document.startViewTransition) await update();
    else await document.startViewTransition(update).updateCallbackDone;
  };
  return { other, href, prefetch, change };
}
