import { compareMessages, compile } from '@portfolio/content/messages';
import en from '@portfolio/content/translations/en.json';
import pl from '@portfolio/content/translations/pl.json';
import playgroundEn from '@portfolio/content/translations/playground.en.json';
import playgroundPl from '@portfolio/content/translations/playground.pl.json';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { bundles } from '@/test/render';
import { loadTexts, readyTexts } from './texts';

afterEach(() => vi.resetModules());

describe('translations', () => {
  it('have the same keys, parameters and plural forms in both languages', () => {
    expect(compareMessages(en, pl, 'pl')).toEqual([]);
    expect(compareMessages(playgroundEn, playgroundPl, 'pl')).toEqual([]);
    expect(compareMessages(en, en, 'en')).toEqual([]);
  });

  it('are compared strictly', () => {
    const reference = { a: 'Text', b: '{name} is down', c: { one: '{count} role', other: '{count} roles' } };
    expect(compareMessages(reference, { a: 'Tekst', b: '{nazwa} nie działa', c: { one: '{count} rola', other: '{count} roli' }, d: '' }, 'pl')).toEqual([
      'b: parameters {nazwa} instead of {name}',
      'c: missing plural forms few,many',
      'd: unknown key',
    ]);
    expect(compareMessages(reference, { b: 'nie działa', c: 'role' }, 'pl')).toEqual(['a: missing', 'b: parameters {} instead of {name}', 'c: a different kind of message']);
  });

  it('choose the Polish plural form', () => {
    const count = (n: number) => bundles.pl.ui.experience.count({ count: n });
    expect([0, 1, 2, 4, 5, 12, 22, 25].map(count)).toEqual(['0 stanowisk', '1 stanowisko', '2 stanowiska', '4 stanowiska', '5 stanowisk', '12 stanowisk', '22 stanowiska', '25 stanowisk']);
    expect([1, 2].map((n) => bundles.en.ui.experience.count({ count: n }))).toEqual(['1 role', '2 roles']);
  });

  it('put values into the sentence and leave other text alone', () => {
    const messages = compile<{ a: (v: { name: string }) => string; b: string[] }>({ a: '{name}, {name}!', b: ['plain'] }, 'en');
    expect(messages.a({ name: '$& {x}' })).toBe('$& {x}, $& {x}!');
    expect(messages.b).toEqual(['plain']);
  });
});

describe('loading', () => {
  it('uses texts that are already there and asks again after a failed download', async () => {
    const fetching = vi.fn<typeof fetch>().mockResolvedValue(new Response('', { status: 503 }));
    vi.stubGlobal('fetch', fetching);
    await expect(loadTexts('site', 'pl')).resolves.toBe(readyTexts('site', 'pl'));
    expect(fetching).not.toHaveBeenCalled();

    vi.resetModules();
    const fresh = await import('./texts');
    await expect(fresh.loadTexts('site', 'en')).rejects.toThrow('503');
    fetching.mockResolvedValue(Response.json({ content: {}, ui: { greeting: 'Hello {name}' } }));
    const { ui } = await fresh.loadTexts('site', 'en');
    expect((ui as unknown as { greeting: (v: object) => string }).greeting({ name: 'Ada' })).toBe('Hello Ada');
    await fresh.loadTexts('site', 'en');
    expect(fetching).toHaveBeenCalledTimes(2);
  });
});
