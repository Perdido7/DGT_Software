import json from '@portfolio/content/en.json';
import { levelOf, yearsIn } from '@portfolio/content/levels';
import type { PublicContent } from '@portfolio/content';
import { describe, expect, it } from 'vitest';

describe('years with a technology', () => {
  it.each([
    ['one role', [['2020-07', '2024-11']], 52],
    ['roles that follow each other', [['2018-05', '2020-07'], ['2020-07', '2024-11']], 78],
    ['a gap, which does not count', [['2015-05', '2017-03'], ['2018-05', '2020-07']], 48],
    ['an overlap, which counts once', [['2020-01', '2021-01'], ['2020-07', '2021-07']], 18],
    ['a role inside another one, in any order', [['2020-07', '2020-10'], ['2020-01', '2021-01']], 12],
    ['a role that goes on', [['2026-01', null]], 11],
    ['no role', [], 0],
  ] as const)('counts %s', (_, periods, months) => {
    expect(yearsIn(periods.map(([start, end]) => ({ start, end })), '2026-12')).toBeCloseTo(months / 12);
  });

  it.each([
    [0, 1], [0.99, 1], [1, 2], [2.99, 2], [3, 3], [6.99, 3], [7, 4], [9.99, 4], [10, 5], [30, 5],
  ])('%s years are level %s', (years, level) => {
    expect(levelOf(years)).toBe(level);
  });
});

describe('levels in the content', () => {
  const { items } = (json as unknown as PublicContent).technologies;
  const level = (id: string) => items.find((t) => t.id === id)!.level;

  it('agrees with what the owner said: .NET almost at the top, React in the middle', () => {
    expect(level('dotnet')).toBe(4);
    expect(level('react')).toBe(3);
  });

  it('gives the lowest level to a technology without a role and without stated years', () => {
    expect(level('aws')).toBe(1);
    expect(level('cursor')).toBe(2);
  });

  it('gives no level to practices and to what only this site uses', () => {
    for (const t of items) expect(t.level === null, t.id).toBe(Boolean(t.practice) || t.evidence === 'this-site');
  });
});
