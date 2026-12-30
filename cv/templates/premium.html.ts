import type { Position } from '../../content/schema/index.ts';
import { formatMonth, formatPeriod, mainTechnologies, techSentence, type Cv } from '../generator/model.ts';
import { contactLink, each, esc, htmlDocument, typeset } from './html.ts';
import { labels } from './labels.ts';
import { premiumCss, type Density } from './premium.css.ts';
import { premiumDetail, premiumSummary, rolesOnFirstPage } from './selection.ts';

const sentences = (text: string) => text.split(/(?<=\.) (?=\p{Lu})/u);

export function renderPremiumHtml(cv: Cv, fontCss: string, density: Density): string {
  const { locale, content } = cv;
  const { profile, positions } = content;
  const l = labels[locale];
  const t = (text: string) => typeset(locale, text);

  const section = (id: string, title: string, body: string, className = '') =>
    `<section class="row ${className}" aria-labelledby="${id}">
<h2 id="${id}">${esc(title)}</h2>
<div class="body">
${body}
</div>
</section>`;

  const entry = (p: Position, index: number) => {
    const d = premiumDetail(p, index);
    const place = p.contract ? `${p.location}, ${l.contract.toLowerCase()}` : p.location;
    const page = index < rolesOnFirstPage ? '' : index === rolesOnFirstPage ? ' p2 turn' : ' p2';
    return `<article class="row entry${page}">
<h3><span class="role">${esc(p.role)}</span>, <span class="company">${esc(p.company)}</span></h3>
<div class="meta">
<p class="period">${esc(formatPeriod(locale, p.start, p.end))}</p>
<p>${esc(place)}</p>
${p.client ? `<p>${esc(l.client)}: ${esc(p.client)}</p>` : ''}
</div>
<div class="body">
<p>${t(p.summary)}</p>
${d.bullets.length ? `<ul>\n${each(d.bullets, (b) => `<li>${t(b)}</li>`)}\n</ul>` : ''}
${d.engagements.length ? `<dl>\n${each(d.engagements, (e) => `<div><dt>${esc(e.name)}:</dt> <dd>${t(e.text)}</dd></div>`)}\n</dl>` : ''}
</div>
</article>`;
  };

  const body = `<main class="sheet">
<header>
<img class="photo" alt="${esc(cv.photo.alt)}" src="data:image/jpeg;base64,${cv.photo.jpeg.toString('base64')}">
<h1>${esc(profile.identity.fullName)}</h1>
<div class="intro">
<div>
<p class="headline">${esc(profile.identity.headline)}</p>
<p class="positioning">${esc(profile.identity.positioning.join(', '))}</p>
</div>
<address>
${each(cv.contact, (c) => `<p>${contactLink(c)}</p>`)}
</address>
</div>
</header>
${section(
  'profile',
  l.premium.profile,
  `<p class="lead">${sentences(profile.valueProposition).map((x) => `<span>${t(x)}</span>`).join(' ')}</p>
${each(premiumSummary(profile.summary.cv), (p) => `<p>${t(p)}</p>`)}`,
  'first',
)}
${section(
  'achievements',
  l.premium.achievements,
  `<div class="achievements pair">
${each(profile.achievements, (a) => `<div><h3>${t(a.title)}</h3>\n<p>${t(a.text)}</p></div>`)}
</div>`,
)}
${section(
  'competencies',
  l.premium.competencies,
  `<dl class="competencies">
${each(profile.competencies, (c) => `<div><dt>${esc(c.title)}</dt> <dd>${t(techSentence(cv, mainTechnologies(c)))}</dd></div>`)}
</dl>`,
)}
<section class="experience" aria-labelledby="experience">
<h2 id="experience">${esc(l.premium.experience)}</h2>
${each(positions, entry)}
</section>
<div class="facts p2">
${section(
  'education',
  l.premium.education,
  each(
    [...Map.groupBy(profile.education, (e) => e.school)],
    ([school, degrees]) =>
      `<div><p><strong>${esc(school)}</strong></p>
${each(degrees, (e) => `<p class="line"><span>${esc(e.degree)}, ${esc(e.field)}</span> <span class="when">${esc(formatPeriod(locale, e.start, e.end))}</span></p>`)}</div>`,
  ),
)}
${section(
  'courses',
  l.premium.courses,
  each(
    profile.courses,
    (c) => `<p class="line"><span>${esc(c.title)}</span> <span class="when">${esc(formatMonth(locale, c.date))}</span></p>`,
  ),
)}
${section('languages', l.premium.languages, each(profile.languages, (x) => `<p>${esc(x.name)}, ${esc(x.level)}</p>`))}
${section(
  'cooperation',
  l.premium.cooperation,
  `<div class="pair">\n${each([...profile.cooperation, ...(profile.availability ? [profile.availability] : [])], (x) => `<p>${t(x)}</p>`)}\n</div>`,
)}
${section('direction', l.premium.direction, `<p>${t(profile.summary.direction)}</p>`)}
</div>
<p class="consent p2">${t(profile.gdprConsent)}</p>
</main>`;

  return htmlDocument(cv, `${fontCss}\n${premiumCss(density)}`, body);
}
