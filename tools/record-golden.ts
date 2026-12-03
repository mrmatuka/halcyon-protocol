import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { listBookIds, recordBook } from './lib/goldenTrace';

/**
 * E1.1 – Az arany teszt pillanatképeinek (újra)rögzítése: `npm run golden:record`.
 *
 * Csak akkor futtasd, ha a könyv **tartalma** szándékosan megváltozott. Motor-refaktor közben
 * a pillanatképet TILOS újrarögzíteni: a teszt éppen azt igazolja, hogy a viselkedés nem változott.
 */
const outDir = join('tests', 'fixtures', 'golden');
mkdirSync(outDir, { recursive: true });

for (const bookId of listBookIds()) {
  const book = recordBook(bookId);
  const file = join(outDir, `${bookId}.json`);
  const options = (await resolveConfig(file)) ?? {};
  writeFileSync(file, await format(JSON.stringify(book), { ...options, parser: 'json' }));
  const endings = new Set(book.runs.map((run) => run.endingId));
  console.log(
    `${bookId}: ${book.runs.length} futás, ${endings.size} különböző befejezés → ${file}`,
  );
}
