import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atsBlocks } from '../templates/ats.ts';
import { typeset } from '../templates/html.ts';
import { allBullets, formatPeriod, loadCv, locales, techLabels, techSentence } from '../generator/model.ts';

test('dates follow the convention of each language', () => {
  assert.equal(formatPeriod('en', '2025-02', '2026-03'), 'Feb 2025 – Mar 2026');
  assert.equal(formatPeriod('pl', '2025-02', null), '02.2025 – obecnie');
});

test('technologies without professional evidence never reach a CV', () => {
  for (const locale of locales) {
    const cv = loadCv(locale);
    const blocked = cv.content.technologies.items.filter((t) => t.evidence === 'this-site' || t.evidence === 'direction');
    assert.ok(blocked.length > 0);
    assert.deepEqual(techLabels(cv, blocked.map((t) => t.id)), []);
    const skills = atsBlocks(cv).flatMap((b) => b.runs.map((r) => r.text)).join('\n');
    for (const t of blocked) assert.ok(!skills.includes(t.label), `${t.label} leaked into the ${locale} CV`);
  }
});

test('technology lists read as a sentence', () => {
  assert.equal(techSentence(loadCv('en'), ['github-actions', 'trunk-based']), 'GitHub Actions, trunk-based delivery');
});

test('the ATS version carries every bullet and engagement', () => {
  for (const locale of locales) {
    const cv = loadCv(locale);
    const bullets = atsBlocks(cv).filter((b) => b.type === 'bullet').length;
    assert.equal(bullets, cv.content.positions.reduce((n, p) => n + allBullets(p).length + p.engagements.length, 0));
  }
});

test('empty contact fields are left out and the phone is opt-in', () => {
  const cv = loadCv('en');
  assert.deepEqual(cv.contact.map((c) => c.kind).filter((k) => k !== 'site' && k !== 'github'), ['email', 'linkedin']);
  assert.ok(cv.contact.every((c) => c.text && c.href));
  assert.equal(loadCv('en', '+48 000 000 000').contact.find((c) => c.kind === 'phone')?.href, 'tel:+48000000000');
});

test('Polish one-letter words, numbers and compounds stay together', () => {
  assert.equal(typeset('pl', 'usługi w chmurze'), 'usługi <span class="nb">w chmurze</span>');
  assert.equal(typeset('en', 'uses Java 11 & trunk-based flow'), 'uses <span class="nb">Java 11</span> &amp; <span class="nb">trunk-based</span> flow');
});
