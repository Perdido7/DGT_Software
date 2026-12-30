import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atsBlocks } from '../templates/ats.ts';
import { typeset } from '../templates/html.ts';
import { renderPremiumHtml } from '../templates/premium.html.ts';
import { allBullets, formatPeriod, loadCv, loadPublicContent, locales, techLabels, techSentence } from '../generator/model.ts';

test('dates follow the convention of each language', () => {
  assert.equal(formatPeriod('en', '2025-02', '2026-03'), 'Feb 2025 – Mar 2026');
  assert.equal(formatPeriod('pl', '2025-02', null), '02.2025 – obecnie');
});

test('technologies without professional evidence never reach a CV', () => {
  for (const locale of locales) {
    const cv = loadCv(locale);
    const blocked = cv.content.technologies.items.filter((t) => t.evidence === 'this-site');
    assert.ok(blocked.length > 0);
    assert.deepEqual(techLabels(cv, blocked.map((t) => t.id)), []);
    const skills = atsBlocks(cv).flatMap((b) => b.runs.map((r) => r.text)).join('\n');
    for (const t of blocked) assert.ok(!skills.includes(t.label), `${t.label} leaked into the ${locale} CV`);
  }
});

test('technology lists read as a sentence', () => {
  assert.equal(techSentence(loadCv('en'), ['github-actions', 'trunk-based']), 'GitHub Actions, trunk-based delivery');
  assert.equal(techSentence(loadCv('pl'), ['angular', 'react', 'typescript']), 'React; wcześniej: Angular');
});

test('both versions group the skills by the same areas, and only the ATS version lists all of them', () => {
  for (const locale of locales) {
    const cv = loadCv(locale);
    const ats = atsBlocks(cv).map((b) => b.runs.map((r) => r.text).join('')).join('\n');
    const premium = renderPremiumHtml(cv, '', [1, 1]);
    for (const area of cv.content.profile.competencies) {
      assert.ok(ats.includes(`${area.title}: ${techLabels(cv, area.technologies).join(', ')}`));
      assert.ok(premium.includes(`<dt>${area.title}</dt>`));
    }
  }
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
  assert.deepEqual(cv.contact.map((c) => c.kind), ['email', 'linkedin', 'github', 'repository']);
  assert.ok(cv.contact.every((c) => c.text && c.href));
  assert.equal(loadCv('en', '+48 000 000 000').contact.find((c) => c.kind === 'phone')?.href, 'tel:+48000000000');
});

test('the address of the website is one setting that reaches both versions, and leaves no trace while it is empty', () => {
  const content = loadPublicContent('en');
  const render = (website: string | null) => {
    const cv = loadCv('en', undefined, { ...content, profile: { ...content.profile, contact: { ...content.profile.contact, website } } });
    return { premium: renderPremiumHtml(cv, '', [1, 1]), ats: atsBlocks(cv).flatMap((b) => b.runs) };
  };
  const { premium, ats } = render('https://www.example.com/');
  assert.ok(premium.includes('<a href="https://www.example.com/">example.com</a>'));
  assert.ok(ats.some((r) => r.text === 'Website: ') && ats.some((r) => r.href === 'https://www.example.com/'));

  const without = render(null);
  assert.ok(!without.premium.includes('example.com') && !without.premium.includes('Website'));
  assert.ok(!without.ats.some((r) => r.text.startsWith('Website')));
});

test('experience with AI tools is on both CVs as declared, without a client', () => {
  for (const locale of locales) {
    const cv = loadCv(locale);
    const tools = cv.content.technologies.items.filter((t) => ['cursor', 'github-copilot', 'claude'].includes(t.id));
    assert.deepEqual(tools.map((t) => [t.evidence, t.positions.length]), [['declared', 0], ['declared', 0], ['declared', 0]]);
    const [premium, ats] = [renderPremiumHtml(cv, '', [1, 1]), atsBlocks(cv).flatMap((b) => b.runs.map((r) => r.text)).join('\n')];
    for (const { label } of tools) assert.ok(premium.includes(label) && ats.includes(label), label);
  }
});

test('Polish one-letter words, numbers and compounds stay together', () => {
  assert.equal(typeset('pl', 'usługi w chmurze'), 'usługi <span class="nb">w chmurze</span>');
  assert.equal(typeset('en', 'uses Java 11 & trunk-based flow'), 'uses <span class="nb">Java 11</span> &amp; <span class="nb">trunk-based</span> flow');
});
