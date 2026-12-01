import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bookEngineVersion, bookIdSchema } from '../src/platform/bookRelease';
import { androidBookSnapshotPath, publishBook, publishBookSnapshot } from './lib/bookPublication';

const [id, output, engine = String(bookEngineVersion)] = process.argv.slice(2);
if (!id || !output)
  throw new Error('Usage: publish-book.ts <book-id|--snapshot> <output> [min-engine-version]');

if (id === '--snapshot') {
  const snapshot = JSON.parse(await readFile(androidBookSnapshotPath, 'utf8'));
  for (const { manifest, contentVersion } of await publishBookSnapshot(
    'adventures',
    output,
    snapshot,
  )) {
    console.log(manifest.id, contentVersion);
  }
} else {
  bookIdSchema.parse(id);
  const { contentVersion } = await publishBook(join('adventures', id), output, id, Number(engine));
  console.log(id, contentVersion);
}
