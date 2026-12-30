import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import playgroundEn from '@portfolio/content/playground.en.json';
import playgroundPl from '@portfolio/content/playground.pl.json';
import siteEn from '@portfolio/content/site.en.json';
import sitePl from '@portfolio/content/site.pl.json';

import { App } from '@/app/app';
import { localize } from '@/app/bundle';
import { headHtml, metaFor, publicPaths, siteUrl } from '@/app/pages';
import { preloadPage } from '@/app/routes';
import { provideTexts } from '@/app/texts';

export interface RenderedPage {
  url: string;
  locale: string;
  head: string;
  body: string;
}

const files = { en: [siteEn, playgroundEn], pl: [sitePl, playgroundPl] } as const;

export async function renderAll(): Promise<{ pages: RenderedPage[]; siteUrl: string | undefined }> {
  const pages: RenderedPage[] = [];
  for (const locale of ['en', 'pl'] as const) {
    const [site, playground] = files[locale];
    const bundle = { ...provideTexts('site', locale, site), locale };
    provideTexts('playground', locale, playground);
    for (const path of [...publicPaths(bundle), ...(locale === 'en' ? ['/404'] : [])]) {
      await preloadPage(path);
      const url = localize(locale, path);
      const body = renderToString(
        <StrictMode>
          <StaticRouter location={url}>
            <App initial={bundle} />
          </StaticRouter>
        </StrictMode>,
      );
      pages.push({ url, locale, body, head: headHtml(metaFor(path, bundle), bundle) });
    }
  }
  return { pages, siteUrl };
}
