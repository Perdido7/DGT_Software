import { Packer, type Document } from 'docx';
import JSZip from 'jszip';
import { documentDate } from './pdf.ts';

interface EmbeddedFont {
  name: string;
  fallback: string;
  regular: Buffer;
  bold: Buffer;
}

const fontKeys = ['3F2A9C10-6B1D-4E57-9A64-0D5C1B7E2F01', '3F2A9C10-6B1D-4E57-9A64-0D5C1B7E2F02'];

/** ECMA-376 font obfuscation: the first 32 bytes are XORed with the reversed GUID. */
function obfuscate(font: Buffer, guid: string): Buffer {
  const key = Buffer.from(guid.replaceAll('-', ''), 'hex').reverse();
  const out = Buffer.from(font);
  for (let i = 0; i < 32; i++) out[i] = out[i]! ^ key[i % 16]!;
  return out;
}

function embedFont(zip: JSZip, font: EmbeddedFont) {
  const parts = [
    { tag: 'embedRegular', data: font.regular },
    { tag: 'embedBold', data: font.bold },
  ];
  parts.forEach((p, i) => zip.file(`word/fonts/font${i + 1}.odttf`, obfuscate(p.data, fontKeys[i]!)));
  zip.file(
    'word/fontTable.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:fonts xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:font w:name="${font.name}"><w:altName w:val="${font.fallback}"/><w:charset w:val="00"/><w:family w:val="swiss"/><w:pitch w:val="variable"/>${parts
      .map((p, i) => `<w:${p.tag} r:id="rId${i + 1}" w:fontKey="{${fontKeys[i]}}"/>`)
      .join('')}</w:font></w:fonts>`,
  );
  zip.file(
    'word/_rels/fontTable.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${parts
      .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="fonts/font${i + 1}.odttf"/>`)
      .join('')}</Relationships>`,
  );
}

/** Packs the document and removes everything random or time-dependent, so equal content gives equal bytes. */
export async function packDocx(document: Document, font?: EmbeddedFont): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(await Packer.toBuffer(document));
  if (font) {
    embedFont(zip, font);
    const settings = await zip.file('word/settings.xml')!.async('string');
    zip.file('word/settings.xml', settings.replace(/(<w:settings[^>]*>)/, '$1<w:embedTrueTypeFonts/>'));
    const types = await zip.file('[Content_Types].xml')!.async('string');
    if (!types.includes('odttf'))
      zip.file(
        '[Content_Types].xml',
        types.replace(/(<Types[^>]*>)/, '$1<Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/>'),
      );
  }

  const ids = new Map<string, string>();
  const stamp = documentDate.toISOString().replace('.000', '');
  const out = new JSZip();
  for (const name of Object.keys(zip.files).filter((n) => !zip.files[n]!.dir).sort()) {
    const entry = zip.files[name]!;
    const options = { date: documentDate, createFolders: false };
    if (!/\.(xml|rels)$/.test(name)) {
      out.file(name, await entry.async('nodebuffer'), options);
      continue;
    }
    const xml = (await entry.async('string'))
      .replace(/"rId([\w-]{8,})"/g, (_, id: string) => {
        if (!ids.has(id)) ids.set(id, `"rIdLink${ids.size + 1}"`);
        return ids.get(id)!;
      })
      .replace(/(<dcterms:(?:created|modified)[^>]*>)[^<]*/g, `$1${stamp}`);
    out.file(name, xml, options);
  }
  return out.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 9 }, platform: 'DOS' });
}
