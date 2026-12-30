import { describe, expect, it } from 'vitest';
import en from '@portfolio/content/en.json';
import pl from '@portfolio/content/pl.json';
import type { PublicContent } from '@portfolio/content';

import { layoutTechnologies, neighbours } from './tech-graph';

describe.each([['en', en], ['pl', pl]])('technology map, %s', (_, json) => {
  const { items, domains, relations } = (json as unknown as PublicContent).technologies;
  const { districts, places } = layoutTechnologies(items, domains);

  it('places every technology once, inside its own district', () => {
    expect(places.size).toBe(items.length);
    for (const item of items) {
      const [x, y] = places.get(item.id)!;
      const d = districts.find((district) => district.id === item.domain)!;
      expect(x > d.x && x < d.x + d.width && y > d.y && y < d.y + d.depth, item.id).toBe(true);
    }
  });

  it('keeps districts apart', () => {
    for (const [i, a] of districts.entries())
      for (const b of districts.slice(i + 1)) {
        const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.depth <= b.y || b.y + b.depth <= a.y;
        expect(apart, `${a.id} and ${b.id}`).toBe(true);
      }
  });

  it('links in both directions', () => {
    const links = neighbours(relations);
    for (const [a, b] of relations) {
      expect(links.get(a)).toContain(b);
      expect(links.get(b)).toContain(a);
    }
  });
});
