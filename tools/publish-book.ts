import { join } from 'node:path';
import { bookEngineVersion, bookIdSchema } from '../src/platform/bookRelease';
import { publishBook } from './lib/bookPublication';

const [id, output, engine = String(bookEngineVersion)] = process.argv.slice(2);
if (!id || !output)
  throw new Error('Usage: publish-book.ts <book-id> <output> [min-engine-version]');
bookIdSchema.parse(id);
const { contentVersion } = await publishBook(join('adventures', id), output, id, Number(engine));
console.log(id, contentVersion);
