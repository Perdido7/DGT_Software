import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router';
import playgroundEn from '@portfolio/content/playground.en.json';
import playgroundPl from '@portfolio/content/playground.pl.json';
import siteEn from '@portfolio/content/site.en.json';
import sitePl from '@portfolio/content/site.pl.json';

import { App } from '@/app/app';
import { localeOf, withoutLocale } from '@/app/bundle';
import { preloadPage } from '@/app/routes';
import { provideTexts } from '@/app/texts';

export const bundles = {
  en: { locale: 'en' as const, ...provideTexts('site', 'en', siteEn), playground: provideTexts('playground', 'en', playgroundEn) },
  pl: { locale: 'pl' as const, ...provideTexts('site', 'pl', sitePl), playground: provideTexts('playground', 'pl', playgroundPl) },
};

/** Renders the whole application at an address, with the real content. */
export async function renderAt(path: string) {
  const pathname = path.split(/[?#]/)[0]!;
  const bundle = bundles[localeOf(pathname)];
  await preloadPage(withoutLocale(pathname));
  const view = render(
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <App initial={bundle} />
      </MemoryRouter>
    </StrictMode>,
  );
  return { ...view, ...bundle };
}
