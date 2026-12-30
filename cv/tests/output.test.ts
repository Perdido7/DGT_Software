import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { packDocx } from '../generator/docx.ts';
import { docxFaces } from '../generator/fonts.ts';
import { loadCv, publicDir } from '../generator/model.ts';
import { textChecks, validateAll, validateHtml } from '../generator/validate.ts';
import { premiumDocument } from '../templates/premium.docx.ts';

test('every generated file passes validation', async (t) => {
  const results = await validateAll(publicDir);
  assert.equal(results.length, 12);
  for (const { file, checks } of results)
    await t.test(file, () => {
      assert.deepEqual(checks.filter((c) => !c.ok), []);
    });
});

test('DOCX output is reproducible and matches the committed file', async () => {
  const cv = loadCv('pl');
  const font = { name: 'Archivo', fallback: 'Arial', ...(await docxFaces()) };
  const [a, b] = [await packDocx(premiumDocument(cv), font), await packDocx(premiumDocument(cv), font)];
  assert.ok(Buffer.from(a).equals(Buffer.from(b)));
  assert.ok(Buffer.from(a).equals(readFileSync(join(publicDir, 'Dawid_Jaloszynski_Premium_CV_PL.docx'))));
});

test('validation notices a phone number, a placeholder, a missing fact and an external request', () => {
  const cv = loadCv('en');
  const html = readFileSync(join(publicDir, 'Dawid_Jaloszynski_ATS_CV_EN.html'), 'utf8');
  const failures = (changed: string) => validateHtml(cv, 'ATS', changed).filter((c) => !c.ok).map((c) => c.name);
  assert.deepEqual(failures(html), []);
  assert.ok(failures(html.replace('</h1>', '</h1><p>+48 600 100 200</p>')).includes('no phone number'));
  assert.ok(failures(html.replace('</h1>', ' undefined</h1>')).some((n) => n.startsWith('no replacement characters')));
  assert.ok(failures(html.replaceAll('Quadient', 'Q')).some((n) => n.startsWith('every company')));
  assert.ok(failures(html.replace('</h1>', '</h1><img src="https://example.com/a.png">')).includes('no external requests'));
  const premium = readFileSync(join(publicDir, 'Dawid_Jaloszynski_Premium_CV_EN.html'), 'utf8');
  const second = validateHtml(cv, 'Premium', premium.replace('</h1>', '</h1><img alt="" src="data:image/png;base64,AAAA">')).filter((c) => !c.ok);
  assert.deepEqual(second.map((c) => c.name), ['no external requests']);
  assert.deepEqual(validateHtml(cv, 'Premium', premium.replace(/<img [^>]*>/, '')).filter((c) => !c.ok).map((c) => c.name), ['one portrait with alternative text']);
  const swapped = textChecks(cv, 'ATS', 'Languages Education', false);
  assert.ok(swapped.some((c) => !c.ok && c.name.startsWith('section headings')));
});
