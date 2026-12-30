// Cuts the portrait for the site and the CV out of the original. The original is not in the repository, the results are:
//   pdfimages -all source-materials/Dawid_Jaloszynski_source_CV.pdf /tmp/photo
//   npm run photo -w content -- /tmp/photo-000.jpg
// It only crops and resizes. Sharp drops all metadata unless told otherwise.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const original = process.argv[2];
if (!original) throw new Error('Pass the path of the original photo.');

const content = join(import.meta.dirname, '../assets');
const site = join(import.meta.dirname, '../../src/frontend/src/assets');
for (const dir of [content, site]) mkdirSync(dir, { recursive: true });

const crop = { left: 60, top: 70, width: 780, height: 975 };
const portrait = await sharp(original).extract(crop).toColourspace('srgb').png().toBuffer();
const at = (width: number) => sharp(portrait).resize({ width });

for (const width of [320, 480, 780]) {
  await at(width).avif({ quality: 55, effort: 9 }).toFile(join(site, `portrait-${width}.avif`));
  await at(width).webp({ quality: 78, effort: 6 }).toFile(join(site, `portrait-${width}.webp`));
}
await at(480).jpeg({ quality: 82, mozjpeg: true }).toFile(join(site, 'portrait-480.jpg'));
await at(480).jpeg({ quality: 88, mozjpeg: true }).toFile(join(content, 'portrait.jpg'));
