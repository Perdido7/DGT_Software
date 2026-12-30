import { HeadingLevel, Paragraph, TextRun, type Document } from 'docx';
import type { Cv } from '../generator/model.ts';
import { atsBlocks, type Block } from './ats.ts';
import { createDocument, link } from './docx.ts';

const kinds: Record<Block['type'], object> = {
  name: { heading: HeadingLevel.TITLE },
  headline: { style: 'Headline' },
  contact: {},
  section: { heading: HeadingLevel.HEADING_1 },
  role: { heading: HeadingLevel.HEADING_2 },
  text: {},
  bullet: { numbering: { reference: 'bullets', level: 0 } },
  small: { style: 'Consent' },
};

export function atsDocument(cv: Cv): Document {
  const paragraphs = atsBlocks(cv).map(
    (b, i, all) =>
      new Paragraph({
        ...kinds[b.type],
        keepLines: b.type === 'bullet' || b.type === 'role',
        ...(b.keep && { keepNext: true }),
        ...(b.type === 'role' && all[i - 1]?.type === 'section' && { spacing: { before: 0 } }),
        children: b.runs.map((r) => (r.href ? link(r.text, r.href) : new TextRun({ text: r.text, ...(r.bold && { bold: true }) }))),
      }),
  );
  return createDocument(
    cv,
    {
      font: 'Arial',
      link: '174EA6',
      bullet: { character: '•', color: '1C232B', left: 4.5, hanging: 4.5 },
      margins: { side: 17, top: 14, bottom: 14 },
      title: { size: 23, bold: true, color: '0F2542', after: 5 },
      heading1: { size: 13, bold: true, color: '0F2542', before: 12, after: 4, keepNext: true, border: { side: 'bottom', size: 4, color: 'B9C3CF', space: 3 } },
      heading2: { size: 10, bold: true, color: '0F2542', before: 9, after: 1.5, line: 1.1, keepNext: true },
      body: { size: 9.5, color: '1C232B', after: 1.2, line: 1.1 },
    },
    paragraphs,
    { Headline: { size: 12.5, color: '0F2542', after: 3 }, Consent: { size: 8, color: '4A5562', before: 10, line: 1.15 } },
  );
}
