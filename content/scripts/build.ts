// Validates content/** and writes publishable JSON files to content/dist:
//   {locale}.json             resolved content, used by the CV generator
//   site.{locale}.json        the same content plus interface texts, downloaded by the browser
//   playground.{locale}.json  texts of the simulations, downloaded only on the lab page
//   messages.ts               types of the interface texts
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { levelOf, yearsIn, type Level } from '../schema/levels.ts';
import { compareMessages, typeOf } from '../schema/messages.ts';
import { contentSchema, locales, type Locale, type PublicContent, type SourceContent, type Usage } from '../schema/index.ts';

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
    roadmap: readYaml('profile/roadmap.yaml'),
    technologies: readYaml('profile/technologies.yaml'),
    positions: readDir('experience'),
    projects: readDir('projects'),
  });
  if (!result.success) throw new Error(`Content is invalid:\n${z.prettifyError(result.error)}`);
  return result.data;
}

/** Interface texts of both languages, checked to have the same keys, parameters and all plural forms. */
export function loadMessages(name: '' | 'playground.') {
  const [en, pl] = locales.map((locale) => JSON.parse(readFileSync(join(root, `translations/${name}${locale}.json`), 'utf8')) as unknown);
  const problems = [...compareMessages(en, en, 'en'), ...compareMessages(en, pl, 'pl')];
  if (problems.length > 0) throw new Error(`Translations in ${name}*.json differ:\n${problems.join('\n')}`);
  return { en, pl };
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

function usageOf({ id, evidence }: SourceContent['technologies']['items'][number], { positions, technologies }: SourceContent): Usage {
  if (evidence !== 'commercial') return evidence;
  return positions.some((p) => p.technologies.includes(id) && p.start >= technologies.recentSince) ? 'recent' : 'earlier';
}

/** Years with a technology: as stated by the owner, or the time in roles that name it. */
export function yearsOf({ id, stated }: SourceContent['technologies']['items'][number], { positions }: SourceContent): number {
  return stated?.years ?? yearsIn(positions.filter((p) => p.technologies.includes(id)), new Date().toISOString().slice(0, 7));
}

/** Practices have no level. A technology that only this site uses has none either. */
function publicLevel(t: SourceContent['technologies']['items'][number], source: SourceContent): Level | null {
  return t.practice || t.evidence === 'this-site' ? null : levelOf(yearsOf(t, source));
}

const withoutStated = ({ stated: _, ...rest }: SourceContent['technologies']['items'][number]) => rest;

export function toPublic(source: SourceContent, locale: Locale): PublicContent {
  const disclose = source.profile.publication.discloseClientNames;
  const { publication: _, ...profile } = source.profile;
  return resolve(
    {
      locale,
      profile,
      practice: source.practice,
      roadmap: source.roadmap.stages.map(({ source: basis, ...stage }) => {
        const roles = source.positions.filter((p) => basis.includes(p.id));
        const spans: { start: string; end: string | null }[] = basis === 'education' ? source.profile.education : roles;
        const ends = spans.map((s) => s.end);
        return {
          ...stage,
          positions: roles.map((p) => p.id),
          period: spans.length > 0 ? { start: spans.map((s) => s.start).sort()[0]!, end: ends.includes(null) ? null : ends.sort().at(-1)! } : null,
        };
      }),
      technologies: {
        ...source.technologies,
        items: source.technologies.items.map((t) => ({
          ...withoutStated(t),
          level: publicLevel(t, source),
          positions: source.positions.filter((p) => p.technologies.includes(t.id)).map((p) => p.id),
          projects: source.projects.filter((p) => p.technologies.includes(t.id)).map((p) => p.id),
          usage: usageOf(t, source),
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
  const [ui, playground] = [loadMessages(''), loadMessages('playground.')];
  for (const locale of locales) {
    const content = toPublic(source, locale);
    writeIfChanged(join(dist, `${locale}.json`), JSON.stringify(content));
    writeIfChanged(join(dist, `site.${locale}.json`), JSON.stringify({ content, ui: ui[locale] }));
    writeIfChanged(join(dist, `playground.${locale}.json`), JSON.stringify(playground[locale]));
  }
  writeIfChanged(join(dist, 'messages.ts'), `// Generated from translations/en.json by scripts/build.ts.\nexport interface Ui ${typeOf(ui.en)}\n`);
  writeIfChanged(join(dist, 'schema.json'), JSON.stringify(z.toJSONSchema(contentSchema, { io: 'input' }), null, 2));
  console.log(`content: ${source.positions.length} positions, ${source.projects.length} projects, ${source.technologies.items.length} technologies`);
}
