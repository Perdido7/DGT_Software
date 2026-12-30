import { z } from 'zod';
import type { Level } from './levels.ts';

export const locales = ['en', 'pl'] as const;
export type Locale = (typeof locales)[number];

const text = z.union([z.string().min(1), z.strictObject({ en: z.string().min(1), pl: z.string().min(1) })]);
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'expected YYYY-MM');
const slug = z.string().regex(/^[a-z0-9-]+$/);
const httpsUrl = z.url({ protocol: /^https$/ });

export const profileTags = ['backend', 'cloud', 'devops', 'architecture', 'fullstack'] as const;
export const evidenceLevels = ['commercial', 'declared', 'this-site'] as const;
/** Where a technology comes from: a role since `recentSince`, only older roles, or no role. The CVs mark the older ones. */
export type Usage = 'recent' | 'earlier' | 'declared' | 'this-site';
export const treeParts = ['roots', 'trunk', 'branch', 'crown'] as const;
export const nodeKinds = [
  'client', 'gateway', 'service', 'worker', 'broker', 'database', 'cache', 'external', 'cloud', 'security', 'pipeline',
] as const;
export const edgeKinds = ['request', 'event', 'data', 'failure'] as const;
export const caseSections = [
  'context', 'problem', 'constraints', 'architecture', 'implementation', 'tradeoffs', 'security', 'testing', 'deployment', 'outcomes',
] as const;

const profile = z.strictObject({
  identity: z.strictObject({ fullName: z.string(), headline: text, positioning: z.array(text) }),
  publication: z.strictObject({ discloseClientNames: z.boolean() }),
  contact: z.strictObject({
    email: z.email(),
    linkedin: httpsUrl.nullable(),
    github: httpsUrl.nullable(),
    repository: httpsUrl.nullable(),
    website: httpsUrl.nullable(),
  }),
  availability: text.nullable(),
  cooperation: z.array(text),
  valueProposition: text,
  experienceLabel: text,
  summary: z.strictObject({ brief: text, cv: z.array(text), direction: text }),
  targetRoles: z.array(z.string()),
  achievements: z.array(z.strictObject({ id: slug, title: text, text, positions: z.array(slug).min(1) })),
  competencies: z.array(z.strictObject({ id: slug, title: text, technologies: z.array(slug).min(1), minor: z.array(slug).optional() })),
  education: z.array(z.strictObject({ degree: text, field: text, school: text, start: month, end: month })),
  courses: z.array(z.strictObject({ title: text, date: month })),
  languages: z.array(z.strictObject({ name: text, level: text })),
  interests: z.array(text),
  gdprConsent: text,
});

const practice = z.strictObject({
  opening: z.strictObject({ lead: text, path: text, projects: text }),
  teams: text,
  outside: text,
  lead: text,
  decisions: text,
  ai: z.strictObject({
    lead: text,
    points: z.array(z.strictObject({ id: slug, title: text, text })),
    technologies: z.array(slug),
  }),
  principles: z.array(z.strictObject({ id: slug, title: text, text })),
  areas: z.array(z.strictObject({ id: slug, title: text, text, basis: text })),
});

/** Years of work as the owner gave them. They replace the years computed from the roles. */
const stated = z.strictObject({ years: z.number().min(0).max(40), source: z.string().min(1) });

const technologies = z.strictObject({
  recentSince: month,
  domains: z.array(z.strictObject({ id: slug, title: text })),
  items: z.array(
    z.strictObject({ id: slug, label: text, domain: slug, evidence: z.enum(evidenceLevels), practice: z.literal(true).optional(), stated: stated.optional(), note: text }),
  ),
  relations: z.array(z.tuple([slug, slug])),
});

const roadmap = z.strictObject({
  stages: z.array(
    z.strictObject({
      id: slug,
      part: z.enum(treeParts),
      source: z.union([z.literal('education'), z.literal('today'), z.array(slug).min(1)]),
      title: text,
      text,
      value: z.strictObject({ title: text, text }),
      technologies: z.array(slug),
      skills: z.array(text),
    }),
  ),
});

const position = z.strictObject({
  id: slug,
  company: z.string(),
  role: z.string(),
  client: z.strictObject({ name: z.string(), generic: text }).nullable(),
  contract: z.boolean(),
  start: month,
  end: month.nullable(),
  location: text,
  domain: text,
  tags: z.array(z.enum(profileTags)).min(1),
  technologies: z.array(slug),
  summary: text,
  achievements: z.array(text),
  architecture: z.array(text),
  responsibilities: z.array(text),
  challenges: z.array(text),
  leadership: z.array(text),
  engagements: z
    .array(z.strictObject({ name: z.string(), generic: text, technologies: z.array(slug), text }))
    .default([]),
});

const diagram = z.strictObject({
  caption: text,
  nodes: z.array(z.strictObject({ id: slug, kind: z.enum(nodeKinds), x: z.number(), y: z.number(), label: text })),
  edges: z.array(z.strictObject({ from: slug, to: slug, kind: z.enum(edgeKinds), label: text.optional() })),
});

const project = z.strictObject({
  id: slug,
  kind: z.enum(['commercial', 'personal']),
  position: slug.nullable(),
  title: text,
  teaser: text,
  technologies: z.array(slug),
  sections: z.array(
    z
      .strictObject({
        id: z.enum(caseSections),
        basis: z.enum(['verified', 'commentary']),
        text: text.optional(),
        points: z.array(text).optional(),
      })
      .refine((s) => Boolean(s.text) !== Boolean(s.points), 'a section has either text or points'),
  ),
  diagram,
});

export const contentSchema = z
  .strictObject({
    profile,
    practice,
    roadmap,
    technologies,
    positions: z.array(position).min(1),
    projects: z.array(project),
  })
  .superRefine((c, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    const techIds = new Set(c.technologies.items.map((t) => t.id));
    const domainIds = new Set(c.technologies.domains.map((d) => d.id));
    const positionIds = new Set(c.positions.map((p) => p.id));

    if (techIds.size !== c.technologies.items.length) fail('duplicate technology id');
    for (const t of c.technologies.items) if (!domainIds.has(t.domain)) fail(`technology ${t.id}: unknown domain ${t.domain}`);

    const checkTech = (owner: string, ids: string[]) => {
      for (const id of ids) if (!techIds.has(id)) fail(`${owner}: unknown technology ${id}`);
    };
    c.technologies.relations.forEach((r) => checkTech(`relation ${r.join('-')}`, r));
    c.profile.competencies.forEach((x) => checkTech(`competency ${x.id}`, x.technologies));
    c.projects.forEach((p) => checkTech(`project ${p.id}`, p.technologies));
    for (const x of c.profile.competencies) for (const id of x.minor ?? []) if (!x.technologies.includes(id)) fail(`competency ${x.id}: minor ${id} is not in its technologies`);
    for (const id of techIds) {
      const areas = c.profile.competencies.filter((x) => x.technologies.includes(id));
      if (areas.length !== 1) fail(`technology ${id} belongs to ${areas.length} competencies instead of one`);
    }
    if (!c.positions.some((p) => p.start === c.technologies.recentSince)) fail('recentSince is not the start of a position');

    checkTech('practice.ai', c.practice.ai.technologies);

    const usedCommercially = new Set<string>();
    c.positions.forEach((p, i) => {
      checkTech(`position ${p.id}`, p.technologies);
      p.engagements.forEach((e) => checkTech(`engagement ${e.name}`, e.technologies));
      p.technologies.forEach((t) => usedCommercially.add(t));
      if (p.end && p.end < p.start) fail(`position ${p.id}: ends before it starts`);
      const next = c.positions[i + 1];
      if (next && next.start > p.start) fail(`positions must be reverse chronological at ${p.id}`);
    });

    // The rule that keeps the site honest: a commercial claim needs a position behind it, and vice versa.
    for (const t of c.technologies.items) {
      if (t.evidence === 'commercial' && !usedCommercially.has(t.id)) fail(`${t.id} is marked commercial but no position uses it`);
      if (t.evidence !== 'commercial' && usedCommercially.has(t.id)) fail(`${t.id} is used in a position but not marked commercial`);
    }

    for (const t of c.technologies.items) if (t.evidence === 'this-site' && t.stated) fail(`${t.id} has stated years, so its evidence is at least declared`);

    let previous = '';
    for (const s of c.roadmap.stages) {
      checkTech(`stage ${s.id}`, s.technologies);
      if (typeof s.source === 'string') continue;
      const roles = c.positions.filter((p) => s.source.includes(p.id));
      if (roles.length !== s.source.length) fail(`stage ${s.id}: unknown position`);
      for (const t of s.technologies) if (!roles.some((p) => p.technologies.includes(t))) fail(`stage ${s.id}: ${t} is not used in its positions`);
      const start = roles.map((p) => p.start).sort()[0] ?? '';
      if (start < previous) fail(`stage ${s.id}: stages must be chronological`);
      previous = start;
    }
    const told = c.roadmap.stages.flatMap((s) => (typeof s.source === 'string' ? [] : s.source));
    for (const p of c.positions) if (!told.includes(p.id)) fail(`the roadmap leaves out ${p.id}`);

    for (const p of c.projects) {
      if (p.kind === 'commercial' && (!p.position || !positionIds.has(p.position))) fail(`project ${p.id}: needs a known position`);
      const nodes = new Set(p.diagram.nodes.map((n) => n.id));
      for (const e of p.diagram.edges) if (!nodes.has(e.from) || !nodes.has(e.to)) fail(`project ${p.id}: edge ${e.from}->${e.to} has no node`);
    }
    for (const a of c.profile.achievements)
      for (const id of a.positions) if (!positionIds.has(id)) fail(`achievement ${a.id}: unknown position ${id}`);
  });

export type SourceContent = z.output<typeof contentSchema>;

/** Replaces every { en, pl } pair with a plain string. */
type Resolved<T> = T extends { en: string; pl: string }
  ? string
  : T extends (infer U)[]
    ? Resolved<U>[]
    : T extends object
      ? { [K in keyof T]: Resolved<T[K]> }
      : T;

type WithoutClientSecrets<P> = Omit<P, 'client' | 'engagements'> & {
  client: string | null;
  engagements: { name: string; technologies: string[]; text: string }[];
};

type R = Resolved<SourceContent>;
export type Position = WithoutClientSecrets<R['positions'][number]>;
export type Project = R['projects'][number];
export type Technology = R['technologies']['items'][number] & { positions: string[]; projects: string[]; usage: Usage; level: Level | null };
export type Diagram = Project['diagram'];
export type Stage = Omit<R['roadmap']['stages'][number], 'source'> & { positions: string[]; period: { start: string; end: string | null } | null };
export type NodeKind = (typeof nodeKinds)[number];
export type EdgeKind = (typeof edgeKinds)[number];
export type Evidence = (typeof evidenceLevels)[number];
export type ProfileTag = (typeof profileTags)[number];
export type CaseSection = (typeof caseSections)[number];

export interface PublicContent {
  locale: Locale;
  profile: Omit<R['profile'], 'publication'>;
  practice: R['practice'];
  roadmap: Stage[];
  technologies: { recentSince: string; domains: R['technologies']['domains']; items: Technology[]; relations: [string, string][] };
  positions: Position[];
  projects: Project[];
}
