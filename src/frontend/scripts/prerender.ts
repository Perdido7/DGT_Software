// Turns the client build into static HTML for every public route, plus sitemap.xml and robots.txt.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress } from 'node:zlib';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const template = readFileSync(join(dist, 'index.html'), 'utf8');

interface RenderResult {
  pages: { url: string; locale: string; head: string; body: string }[];
  siteUrl: string | undefined;
}
const { renderAll } = (await import(join(root, 'dist-ssr/entry-server.js'))) as { renderAll: () => Promise<RenderResult> };
const { pages, siteUrl } = await renderAll();

const write = (file: string, content: string) => {
  const target = join(dist, file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
};

const page = (locale: string, head: string, body: string) =>
  template
    .replace('<html lang="en"', `<html lang="${locale}"`)
    .replace('<!--head-->', () => head)
    .replace('<!--app-->', () => body);

for (const { url, locale, head, body } of pages) {
  const file = url === '/404' ? '404.html' : url === '/' ? 'index.html' : `${url.slice(1)}/index.html`;
  write(file, page(locale, head, body));
}

// The private area is a client-rendered shell. The server returns it only after authorization.
write('admin/index.html', page('en', '<title>Analytics</title>\n    <meta name="robots" content="noindex, nofollow">', ''));

const indexable = pages.filter((p) => p.url !== '/404');
write('robots.txt', ['User-agent: *', 'Disallow: /admin/', 'Disallow: /api/', siteUrl ? `\nSitemap: ${siteUrl}/sitemap.xml` : ''].join('\n').trim() + '\n');
if (siteUrl) {
  const urls = indexable.map((p) => `  <url><loc>${siteUrl}${p.url === '/' ? '/' : p.url}</loc></url>`).join('\n');
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
} else {
  console.warn('prerender: VITE_SITE_URL is not set, so canonical URLs, Open Graph images and sitemap.xml are skipped.');
}

const cv = join(root, '../../cv/output');
if (existsSync(cv)) cpSync(cv, join(dist, 'cv'), { recursive: true, filter: (f) => !/private|\.gitignore/.test(f) });

// The server sends these copies to browsers that accept Brotli. The private area has none: it is not served as a file.
const compress = promisify(brotliCompress);
const texts = readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(html|js|css|json|svg)$/.test(f) && !/^(admin|cv)\b/.test(f));
await Promise.all(texts.map(async (f) => writeFileSync(join(dist, `${f}.br`), await compress(readFileSync(join(dist, f))))));

rmSync(join(root, 'dist-ssr'), { recursive: true, force: true });
console.log(`prerender: ${pages.length} pages`);
