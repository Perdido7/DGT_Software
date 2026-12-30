import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';

import { App } from '@/app/app';
import { loadBundle, localize } from '@/app/bundle';
import { headHtml, metaFor, publicPaths, siteUrl } from '@/app/pages';

export interface RenderedPage {
  url: string;
  locale: string;
  head: string;
  body: string;
}

export async function renderAll(): Promise<{ pages: RenderedPage[]; siteUrl: string | undefined }> {
  const pages: RenderedPage[] = [];
  for (const locale of ['en', 'pl'] as const) {
    const bundle = await loadBundle(locale);
    for (const path of [...publicPaths(bundle), ...(locale === 'en' ? ['/404'] : [])]) {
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
