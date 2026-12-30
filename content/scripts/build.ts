// Validates content/** and writes one resolved, publishable JSON file per locale to content/dist.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { contentSchema, locales, type Locale, type PublicContent, type SourceContent } from '../schema/index.ts';

/** Unchanged files keep their timestamp, so a running dev server does not reload for nothing. */
function writeIfChanged(path: string, text: string) {
  if (!existsSync(path) || readFileSync(path, 'utf8') !== text) writeFileSync(path, text);
}

const root = join(import.meta.dirname, '..');
const readYaml = (path: string): unknown => parse(readFileSync(join(root, path), 'utf8'));
const readDir = (dir: string) =>
  readdirSync(join(root, dir))
    .filter((f) => f.endsWith('.yaml'))
    .sort()
    .map((f) => readYaml(join(dir, f)));

export function loadContent(): SourceContent {
  const result = contentSchema.safeParse({
    profile: readYaml('profile/profile.yaml'),
    practice: readYaml('profile/practice.yaml'),
    technologies: readYaml('profile/technologies.yaml'),
    positions: readDir('experience'),
    projects: readDir('projects'),
  });
  if (!result.success) throw new Error(`Content is invalid:\n${z.prettifyError(result.error)}`);
  return result.data;
}

function resolve(value: unknown, locale: Locale): unknown {
  if (Array.isArray(value)) return value.map((v) => resolve(v, locale));
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (typeof o.en === 'string' && typeof o.pl === 'string') return o[locale];
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, resolve(v, locale)]));
  }
  return typeof value === 'string' ? value.trim() : value;
}

export function toPublic(source: SourceContent, locale: Locale): PublicContent {
  const disclose = source.profile.publication.discloseClientNames;
  const { publication: _, ...profile } = source.profile;
  return resolve(
    {
      locale,
      profile,
      practice: source.practice,
      technologies: {
        ...source.technologies,
        items: source.technologies.items.map((t) => ({
          ...t,
          positions: source.positions.filter((p) => p.technologies.includes(t.id)).map((p) => p.id),
          projects: source.projects.filter((p) => p.technologies.includes(t.id)).map((p) => p.id),
        })),
      },
      positions: source.positions.map((p) => ({
        ...p,
        client: p.client && (disclose ? p.client.name : p.client.generic),
        engagements: p.engagements.map((e) => ({
          name: disclose ? e.name : e.generic,
          technologies: e.technologies,
          text: e.text,
        })),
      })),
      projects: source.projects,
    },
    locale,
  ) as PublicContent;
}

if (import.meta.main) {
  const source = loadContent();
  const dist = join(root, 'dist');
  mkdirSync(dist, { recursive: true });
  for (const locale of locales) writeIfChanged(join(dist, `${locale}.json`), JSON.stringify(toPublic(source, locale)));
  writeIfChanged(join(dist, 'schema.json'), JSON.stringify(z.toJSONSchema(contentSchema, { io: 'input' }), null, 2));
  console.log(`content: ${source.positions.length} positions, ${source.projects.length} projects, ${source.technologies.items.length} technologies`);
}
