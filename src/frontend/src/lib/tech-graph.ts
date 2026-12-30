import type { Evidence, Technology } from '@portfolio/content';

export const evidenceColor: Record<Evidence, string> = {
  commercial: 'bg-request', declared: 'bg-muted-foreground', 'this-site': 'bg-data', direction: 'bg-event',
};

/** Direct neighbours of every technology. */
export function neighbours(relations: [string, string][]) {
  const map = new Map<string, Set<string>>();
  const link = (a: string, b: string) => (map.get(a) ?? map.set(a, new Set()).get(a)!).add(b);
  for (const [a, b] of relations) {
    link(a, b);
    link(b, a);
  }
  return map;
}

export interface District {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  depth: number;
}
export interface TechnologyLayout {
  districts: District[];
  places: Map<string, [x: number, y: number]>;
  width: number;
  depth: number;
}

const ROW = 0.86;
const HEADER = 1.6;
const GAP = 0.45;
const COLUMNS = 4;
/** Approximate width of one label character on the board. */
export const CHARACTER = 0.215;

/** One district per domain, packed into columns, one row per technology. No label can overlap another. */
export function layoutTechnologies(items: Technology[], domains: { id: string; title: string }[]): TechnologyLayout {
  const columns = Array.from({ length: COLUMNS }, () => ({ depth: 0, width: 0, domains: [] as { id: string; title: string; members: Technology[] }[] }));
  const byId = domains.map((d) => ({ ...d, members: items.filter((t) => t.domain === d.id) }));
  for (const domain of [...byId].sort((a, b) => b.members.length - a.members.length)) {
    const column = columns.reduce((best, c) => (c.depth < best.depth ? c : best));
    column.depth += HEADER + domain.members.length * ROW + GAP;
    column.width = Math.max(column.width, ...domain.members.map((t) => t.label.length * CHARACTER + 1.3), domain.title.length * CHARACTER * 1.3 + 0.8);
    column.domains.push(domain);
  }

  const width = columns.reduce((sum, c) => sum + c.width + GAP, -GAP);
  const depth = Math.max(...columns.map((c) => c.depth)) - GAP;
  const districts: District[] = [];
  const places = new Map<string, [number, number]>();
  let x = -width / 2;
  for (const column of columns) {
    let y = -depth / 2;
    for (const { id, title, members } of column.domains) {
      const size = HEADER + members.length * ROW;
      districts.push({ id, title, x, y, width: column.width, depth: size });
      members.forEach((t, i) => places.set(t.id, [x + 0.6, y + HEADER - 0.05 + i * ROW]));
      y += size + GAP;
    }
    x += column.width + GAP;
  }
  return { districts, places, width, depth };
}
