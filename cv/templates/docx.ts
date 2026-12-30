import { AlignmentType, Document, ExternalHyperlink, LevelFormat, TextRun, convertMillimetersToTwip, type Paragraph } from 'docx';
import type { Cv } from '../generator/model.ts';
import { page } from './premium.css.ts';

export const mm = convertMillimetersToTwip;

export const languageTag = (cv: Cv) => (cv.locale === 'pl' ? 'pl-PL' : 'en-GB');

export const link = (text: string, href: string) =>
  new ExternalHyperlink({ link: href, children: [new TextRun({ text, style: 'Hyperlink' })] });

interface Style {
  size: number;
  color?: string;
  bold?: boolean;
  before?: number;
  after?: number;
  line?: number;
  keepNext?: boolean;
  border?: { size: number; color: string; space: number; side: 'top' | 'bottom' };
}

const paragraphStyle = (s: Style) => ({
  run: { size: s.size * 2, bold: s.bold ?? false, ...(s.color && { color: s.color }) },
  paragraph: {
    spacing: { before: (s.before ?? 0) * 20, after: (s.after ?? 0) * 20, line: Math.round((s.line ?? 1) * 240) },
    keepNext: s.keepNext ?? false,
    ...(s.border && {
      border: { [s.border.side]: { style: 'single' as const, size: s.border.size, color: s.border.color, space: s.border.space } },
    }),
  },
});

export interface Theme {
  font: string;
  link: string;
  bullet: { character: string; color: string; left: number; hanging: number };
  margins: { side: number; top: number; bottom: number };
  title: Style;
  heading1: Style;
  heading2: Style;
  body: Style;
}

export function createDocument(cv: Cv, theme: Theme, children: Paragraph[], extra: Record<string, Style> = {}): Document {
  const { bullet } = theme;
  return new Document({
    creator: cv.content.profile.identity.fullName,
    lastModifiedBy: cv.content.profile.identity.fullName,
    title: cv.title,
    styles: {
      default: {
        document: { run: { font: theme.font, language: { value: languageTag(cv) }, ...paragraphStyle(theme.body).run }, paragraph: paragraphStyle(theme.body).paragraph },
        title: paragraphStyle(theme.title),
        heading1: paragraphStyle(theme.heading1),
        heading2: paragraphStyle(theme.heading2),
        hyperlink: { run: { color: theme.link, underline: { type: 'none' } } },
      },
      paragraphStyles: Object.entries(extra).map(([name, style]) => ({
        id: name.replace(/ /g, ''),
        name,
        basedOn: 'Normal',
        quickFormat: true,
        ...paragraphStyle(style),
      })),
    },
    numbering: {
      config: [
        {
          reference: 'bullets',
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: bullet.character,
              alignment: AlignmentType.LEFT,
              style: {
                run: { color: bullet.color, font: theme.font },
                paragraph: { indent: { left: mm(bullet.left), hanging: mm(bullet.hanging) } },
              },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: mm(page.width), height: mm(page.height) },
            margin: {
              top: mm(theme.margins.top),
              bottom: mm(theme.margins.bottom),
              left: mm(theme.margins.side),
              right: mm(theme.margins.side),
              header: 0,
              footer: 0,
            },
          },
        },
        children,
      },
    ],
  });
}
