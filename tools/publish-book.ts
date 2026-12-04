import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bookIdSchema, storyBookEngineVersion } from '../src/platform/bookRelease';
import { publishBook, publishBookSnapshot } from './lib/bookPublication';

const [id, output, engine] = process.argv.slice(2);
if (!id || !output)
  throw new Error('Usage: publish-book.ts <book-id|--snapshot> <output> [min-engine-version]');

if (id === '--snapshot') {
  if (engine !== undefined) throw new Error('The catalog snapshot uses the current book engine.');
  const snapshot = JSON.parse(await readFile('content/android-catalog-books.json', 'utf8'));
  for (const { manifest, contentVersion } of await publishBookSnapshot(
    'adventures',
    output,
    snapshot,
  )) {
    console.log(manifest.id, contentVersion);
  }
} else {
  bookIdSchema.parse(id);
  const { contentVersion } = await publishBook(
    join('adventures', id),
    output,
    id,
    engine === undefined ? storyBookEngineVersion : Number(engine),
  );
  console.log(id, contentVersion);
}
