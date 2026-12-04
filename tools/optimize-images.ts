// Converts adventure illustrations (JPEG/PNG) to WebP and rewrites the references.
// Usage: npm run optimize:images -- [--write] [book IDs...]   (default: every book under adventures/)
// Without --write it only reports the possible savings. Converting a published book changes its
// content digest, so run it with --write only when you are about to publish a new edition
// (see docs/android-book-publication.md).
import { readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const MAX_WIDTH = 1376;
const QUALITY = 78;
const root = 'adventures';

const args = process.argv.slice(2);
const write = args.includes('--write');
const ids = args.filter((arg) => !arg.startsWith('--'));
const books =
  ids.length > 0
    ? ids
    : (await readdir(root, { withFileTypes: true }))
        .filter((d) => d.isDirectory())
        .map((d) => d.name);

let before = 0;
let after = 0;
for (const book of books) {
  const imageDir = join(root, book, 'images');
  const files = await readdir(imageDir).catch(() => [] as string[]);
  const converted: string[] = [];
  for (const file of files.filter((name) => /\.(jpe?g|png)$/i.test(name))) {
    const source = join(imageDir, file);
    const target = join(imageDir, file.replace(/\.(jpe?g|png)$/i, '.webp'));
    before += (await stat(source)).size;
    const output = await sharp(source)
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: QUALITY, effort: 6 })
      .toBuffer();
    after += output.length;
    if (!write) continue;
    await writeFile(target, output);
    await unlink(source);
    converted.push(file);
  }
  if (converted.length === 0) continue;
  for (const name of ['illustrations.json', 'manifest.json']) {
    const path = join(root, book, name);
    let text = await readFile(path, 'utf8').catch(() => undefined);
    if (text === undefined) continue;
    for (const file of converted) {
      text = text.replaceAll(`"${file}"`, `"${file.replace(/\.(jpe?g|png)$/i, '.webp')}"`);
      text = text.replaceAll(
        `"images/${file}"`,
        `"images/${file.replace(/\.(jpe?g|png)$/i, '.webp')}"`,
      );
    }
    await writeFile(path, text);
  }
  console.log(`${book}: ${converted.length} images converted`);
}
console.log(
  `${write ? 'Converted' : 'Would convert'}: ${Math.round(before / 1024)} KB -> ${Math.round(after / 1024)} KB`,
);
