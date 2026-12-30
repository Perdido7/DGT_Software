// The ATS version is one linear list of blocks. HTML and DOCX render the same list, so they cannot drift apart.
import { allBullets, formatMonth, formatPeriod, techLabels, type Cv } from '../generator/model.ts';
import { bind, each, esc, htmlDocument } from './html.ts';
import { labels } from './labels.ts';

export interface Run {
  text: string;
  bold?: boolean;
  href?: string;
}
export interface Block {
  type: 'name' | 'headline' | 'contact' | 'section' | 'role' | 'text' | 'bullet' | 'small';
  runs: Run[];
  /** Keep on the same page as the next block. */
  keep?: boolean;
}

export function atsBlocks(cv: Cv): Block[] {
  const { locale, content } = cv;
  const { profile, positions, technologies } = content;
  const l = labels[locale];
  const plain = (type: Block['type'], text: string, keep = false): Block => ({ type, runs: [{ text }], keep });
  const labelled = (type: Block['type'], label: string, text: string): Block => ({
    type,
    runs: [{ text: `${label}: `, bold: true }, { text }],
  });

  const skills = technologies.domains.flatMap((d) => {
    const items = techLabels(cv, technologies.items.filter((t) => t.domain === d.id).map((t) => t.id));
    return items.length ? [labelled('text', d.title, items.join(', '))] : [];
  });

  const roles = positions.flatMap((p) => [
    plain('role', [p.role, p.company, formatPeriod(locale, p.start, p.end), p.location].join(' | '), true),
    plain(
      'text',
      [p.client && `${l.client}: ${p.client}`, p.contract && l.contract, `${l.domain}: ${p.domain}`].filter(Boolean).join(' | '),
      true,
    ),
    plain('text', p.summary, true),
    ...allBullets(p).map((b) => plain('bullet', b)),
    ...p.engagements.map((e) => labelled('bullet', `${l.project} ${e.name}`, e.text)),
    labelled('text', l.technologies, techLabels(cv, p.technologies).join(', ')),
  ]);

  return [
    plain('name', profile.identity.fullName),
    plain('headline', profile.identity.headline),
    plain('text', profile.identity.positioning.join(', ')),
    ...cv.contact.map((c): Block => ({ type: 'contact', runs: [{ text: `${c.label}: ` }, { text: c.text, href: c.href }] })),
    plain('section', l.ats.summary, true),
    ...profile.summary.cv.map((p) => plain('text', p)),
    plain('section', l.ats.skills, true),
    ...skills,
    plain('section', l.ats.experience, true),
    ...roles,
    plain('section', l.ats.education, true),
    ...profile.education.flatMap((e) => [
      plain('role', `${e.degree}, ${e.field} | ${formatPeriod(locale, e.start, e.end)}`, true),
      plain('text', e.school),
    ]),
    plain('section', l.ats.courses, true),
    ...profile.courses.map((c) => plain('text', `${c.title} | ${formatMonth(locale, c.date)}`)),
    plain('section', l.ats.languages, true),
    ...profile.languages.map((x) => plain('text', `${x.name} | ${x.level}`)),
    plain('section', l.ats.additional, true),
    labelled('text', l.premium.cooperation, [...profile.cooperation, profile.availability].filter(Boolean).join('; ')),
    labelled('text', l.premium.direction, profile.summary.direction),
    plain('small', profile.gdprConsent),
  ];
}

const tags: Record<Block['type'], string> = {
  name: 'h1',
  headline: 'p',
  contact: 'p',
  section: 'h2',
  role: 'h3',
  text: 'p',
  bullet: 'li',
  small: 'p',
};

const css = `
@page{size:A4;margin:14mm 17mm}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%}
body{font:400 9.4pt/1.35 "CV Sans",Arial,sans-serif;color:#1c232b;font-variant-ligatures:none;hyphens:manual;text-wrap:pretty;orphans:2;widows:2}
a{color:#174ea6;text-decoration:none}
h1,h2,h3{color:#0f2542;font-weight:700;break-after:avoid}
h1{font-size:23pt;line-height:1.15}
.headline{font-size:12.5pt;margin-top:1mm}
h2{font-size:12.5pt;line-height:1.25;margin-top:5mm;padding-bottom:.8mm;border-bottom:.6pt solid #b9c3cf;margin-bottom:1.6mm}
h3{font-size:9.8pt;margin-top:3.8mm}
h2+h3{margin-top:0}
.keep{break-after:avoid}
p{break-inside:avoid}
p+p{margin-top:.6mm}
ul{padding-left:4.5mm;margin:.8mm 0}
li::marker{content:"•  "}
.nb{white-space:nowrap}
li{margin-top:.45mm;break-inside:avoid}
.small{font-size:8pt;color:#4a5562;margin-top:4mm}
@media screen{body{background:#e9edf2;padding:10mm 0}main{width:210mm;margin:0 auto;background:#fff;padding:16mm 18mm}}
@media screen and (max-width:210mm){body{background:#fff;padding:0}main{width:auto;padding:24px 20px}}
`;

export function renderAtsHtml(cv: Cv, fontCss: string): string {
  const inline = (r: Run) => {
    const text = r.href ? esc(r.text) : bind(cv.locale, r.text);
    return r.href ? `<a href="${esc(r.href)}">${text}</a>` : r.bold ? `<strong>${text}</strong>` : text;
  };
  const blocks = atsBlocks(cv);
  const body = each(blocks, (b, i) => {
    const open = b.type === 'bullet' && blocks[i - 1]?.type !== 'bullet' ? '<ul>\n' : '';
    const close = b.type === 'bullet' && blocks[i + 1]?.type !== 'bullet' ? '\n</ul>' : '';
    const classes = [b.type === 'headline' || b.type === 'small' ? b.type : '', b.keep && tags[b.type] === 'p' ? 'keep' : '']
      .filter(Boolean)
      .join(' ');
    return `${open}<${tags[b.type]}${classes && ` class="${classes}"`}>${b.runs.map(inline).join('')}</${tags[b.type]}>${close}`;
  });
  return htmlDocument(cv, `${fontCss}\n${css}`, `<main>\n${body}\n</main>`);
}
