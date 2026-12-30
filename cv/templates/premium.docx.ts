import { HeadingLevel, HorizontalPositionRelativeFrom, ImageRun, Paragraph, Tab, TabStopType, TextRun, TextWrappingType, VerticalPositionRelativeFrom, type Document, type IParagraphOptions, type ParagraphChild } from 'docx';
import type { Position } from '../../content/schema/index.ts';
import { formatMonth, formatPeriod, mainTechnologies, photoRatio, techSentence, type Cv, type Photo } from '../generator/model.ts';
import { createDocument, link, mm } from './docx.ts';
import { curly } from './html.ts';
import { labels } from './labels.ts';
import { page } from './premium.css.ts';
import { premiumDetail, premiumSummary } from './selection.ts';

// The web design's grid, rebuilt from indents and tab stops: metadata hangs in the left column, text sits in the right one.
const column = 39;
const term = 38;
const right = page.width - 2 * page.side;
const navy = '0F2542';
const soft = '56616F';
const accent = '1C6B3C';
const photoWidth = 26.5;

/** Hangs in the empty left column next to the name, so the text around it stays in one simple flow. */
const portrait = ({ jpeg, alt }: Photo) =>
  new ImageRun({
    type: 'jpg',
    data: jpeg,
    transformation: { width: (photoWidth / 25.4) * 96, height: ((photoWidth * photoRatio) / 25.4) * 96 },
    altText: { name: 'Portrait', title: '', description: alt },
    floating: {
      horizontalPosition: { relative: HorizontalPositionRelativeFrom.MARGIN, offset: 0 },
      verticalPosition: { relative: VerticalPositionRelativeFrom.MARGIN, offset: 0 },
      wrap: { type: TextWrappingType.NONE },
    },
  });

// Polish typography: a one-letter word stays with the next one. English has no such rule, so its text is untouched.
const run = (text: string, options: object = {}) =>
  new TextRun({ text: curly(text).replace(/(?<!\S)([iouwz]) /giu, '$1\u00a0'), ...options });
const tab = () => new TextRun({ children: [new Tab()] });
const endTab = { type: TabStopType.RIGHT, position: mm(right) };

export function premiumDocument(cv: Cv): Document {
  const { locale, content } = cv;
  const { profile, positions } = content;
  const { premium, ...l } = labels[locale];

  const paragraph = (children: ParagraphChild[], options: IParagraphOptions = {}) => new Paragraph({ children, ...options });
  const inColumn = { indent: { left: mm(column) } };
  const body = (text: string, options: IParagraphOptions = {}) => paragraph([run(text)], { ...inColumn, ...options });
  const section = (title: string) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run(title)] });
  const hanging = (left: number, by: number) => ({
    indent: { left: mm(left), hanging: mm(by) },
    tabStops: [{ type: TabStopType.LEFT, position: mm(left) }, endTab],
  });
  const fact = (title: string, children: ParagraphChild[]) =>
    paragraph([run(title, { bold: true, color: navy }), tab(), ...children], { ...hanging(column, column), style: 'Fact' });

  const [firstContact, ...otherContacts] = cv.contact;
  const contactLines = [firstContact!, ...otherContacts];
  const headerTexts = [
    run(profile.identity.headline, { size: 25, color: navy }),
    run(profile.identity.positioning.join(', '), { size: 19, color: soft }),
  ];

  const role = (p: Position, index: number) => {
    const d = premiumDetail(p, index);
    return [
      paragraph(
        [
          run(formatPeriod(locale, p.start, p.end), { size: 18 }),
          tab(),
          run(p.role, { bold: true }),
          run(`, ${p.company}`),
          ...(p.client ? [tab(), run(`${l.client}: ${p.client}`, { size: 18, color: soft })] : []),
        ],
        { ...hanging(column, column), heading: HeadingLevel.HEADING_2 },
      ),
      paragraph(
        [run(p.contract ? `${p.location}, ${l.contract.toLowerCase()}` : p.location, { color: soft }), tab(), run(p.summary)],
        { ...hanging(column, column), keepNext: d.bullets.length + d.engagements.length > 0, keepLines: true },
      ),
      ...d.bullets.map((b) => paragraph([run(b)], { numbering: { reference: 'bullets', level: 0 }, keepLines: true })),
      ...d.engagements.map((e) =>
        paragraph([run(`${e.name}: `, { bold: true, color: navy }), run(e.text)], { ...inColumn, keepLines: true, style: 'Engagement' }),
      ),
    ];
  };

  const degrees = [...Map.groupBy(profile.education, (e) => e.school)].flatMap(([school, items]) => [
    run(school, { bold: true, color: navy }),
    ...items.flatMap((e) => [
      new TextRun({ text: `${e.degree}, ${e.field}`, break: 1 }),
      tab(),
      run(formatPeriod(locale, e.start, e.end), { color: soft }),
    ]),
  ]);

  const children = [
    new Paragraph({ heading: HeadingLevel.TITLE, ...inColumn, children: [portrait(cv.photo), run(profile.identity.fullName)] }),
    ...Array.from({ length: Math.max(headerTexts.length, contactLines.length) }, (_, i) => {
      const contact = contactLines[i];
      const left = headerTexts[i];
      return paragraph([...(left ? [left] : []), ...(contact ? [tab(), link(contact.text, contact.href)] : [])], { ...inColumn, tabStops: [endTab] });
    }),
    section(premium.profile),
    paragraph([run(profile.valueProposition)], { ...inColumn, style: 'Lead' }),
    ...premiumSummary(profile.summary.cv).map((p) => body(p)),
    section(premium.achievements),
    ...profile.achievements.map((a) => paragraph([run(`${a.title}. `, { bold: true, color: accent }), run(a.text)], { ...inColumn, keepLines: true })),
    section(premium.competencies),
    ...profile.competencies.map((c) =>
      paragraph([run(c.title, { bold: true, color: navy }), tab(), run(techSentence(cv, mainTechnologies(c)))], {
        ...hanging(column + term, term),
        style: 'Compact',
      }),
    ),
    section(premium.experience),
    ...positions.flatMap(role),
    paragraph([run(premium.education, { bold: true, color: navy }), tab(), ...degrees], { ...hanging(column, column), style: 'FirstFact' }),
    ...profile.courses.map((c) => fact(premium.courses, [run(c.title), tab(), run(formatMonth(locale, c.date), { color: soft })])),
    fact(premium.languages, [run(profile.languages.map((x) => `${x.name}, ${x.level}`).join('; '))]),
    fact(premium.cooperation, [run([...profile.cooperation, profile.availability].filter(Boolean).join('; '))]),
    fact(premium.direction, [run(profile.summary.direction)]),
    new Paragraph({ style: 'Consent', children: [run(profile.gdprConsent)] }),
  ];

  const line = 1.12;
  return createDocument(
    cv,
    {
      font: 'Archivo',
      link: accent,
      bullet: { character: '–', color: accent, left: column + 3.4, hanging: 3.4 },
      margins: { side: page.side, top: page.top, bottom: page.bottom - 2 },
      title: { size: 31, bold: true, color: navy, after: 7 },
      heading1: { size: 11, bold: true, color: navy, before: 7, after: 2, keepNext: true, border: { side: 'top', size: 4, color: 'CFD6DF', space: 5 } },
      heading2: { size: 10.5, color: navy, before: 7, after: 1, keepNext: true },
      body: { size: 9, color: '2A323C', after: 1, line },
    },
    children,
    {
      Lead: { size: 13.5, color: navy, after: 4, line: 1.16 },
      Compact: { size: 9, line },
      Engagement: { size: 9, before: 1, line },
      'First Fact': { size: 9, before: 9, line, border: { side: 'top', size: 4, color: 'CFD6DF', space: 6 } },
      Fact: { size: 9, before: 3, line },
      Consent: { size: 7.5, color: soft, before: 8, line: 1.15 },
    },
  );
}
