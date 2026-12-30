// Static instances cut from the variable font: Chromium embeds these as ordinary TrueType, not as Type 3 outlines,
// and one complete file per style keeps the kerning between Polish and basic Latin letters.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import subsetFont from 'subset-font';
import { cvRoot } from './model.ts';

const read = (file: string) => readFileSync(join(cvRoot, 'assets/fonts', file));

interface Face {
  family: string;
  weight: number;
  file: string;
  axes?: { wght: number; wdth: number };
}

const archivo = (family: string, wght: number, wdth: number): Face => ({
  family,
  weight: wght,
  file: 'Archivo-Variable.ttf',
  axes: { wght, wdth },
});

export const premiumFaces: Face[] = [
  archivo('Archivo', 400, 100),
  archivo('Archivo', 500, 100),
  archivo('Archivo', 600, 100),
  archivo('Archivo Display', 600, 104),
  archivo('Archivo Narrow', 400, 90),
  archivo('Archivo Narrow', 500, 90),
];

export const atsFaces: Face[] = [
  { family: 'CV Sans', weight: 400, file: 'LiberationSans-Regular.ttf' },
  { family: 'CV Sans', weight: 700, file: 'LiberationSans-Bold.ttf' },
];

const basicCharacters =
  Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + 'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ–—•’„”“\u00a0';

/** @font-face rules with embedded WOFF2. No ligature feature survives, so extracted text is always letter by letter. */
export async function fontFaceCss(faces: Face[], text: string): Promise<string> {
  const characters = [...new Set(basicCharacters + text)].sort().join('');
  const rules = await Promise.all(
    faces.map(async (f) => {
      const data = await subsetFont(read(f.file), characters, {
        targetFormat: 'woff2',
        keepFeatures: ['kern', 'mark', 'ccmp', 'locl'],
        ...(f.axes && { variationAxes: f.axes }),
      });
      return `@font-face{font-family:"${f.family}";font-weight:${f.weight};font-style:normal;src:url(data:font/woff2;base64,${data.toString('base64')}) format("woff2")}`;
    }),
  );
  return rules.join('\n');
}

/** Fonts for embedding in DOCX: full Latin coverage, because the document is meant to be edited. */
export async function docxFaces(): Promise<{ regular: Buffer; bold: Buffer }> {
  let characters = '';
  for (let c = 0x20; c < 0x180; c++) characters += String.fromCharCode(c);
  characters += '–—•…‘’„”“€\u2011\u2009';
  const cut = (wght: number) =>
    subsetFont(read('Archivo-Variable.ttf'), characters, {
      targetFormat: 'truetype',
      keepFeatures: ['kern', 'mark', 'ccmp', 'locl'],
      variationAxes: { wght, wdth: 100 },
    });
  const [regular, bold] = await Promise.all([cut(400), cut(700)]);
  return { regular: regular, bold: bold };
}
