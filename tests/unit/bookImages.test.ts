import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** A kiadási polc minden könyvében (a „_” fejlesztői könyvek képek nélküliek) minden hivatkozott kép (helyszín, változat, tárgykép, portré, borító) létezik. */
const books = readdirSync('adventures', { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
  .map((d) => d.name);

function imageRefs(value: unknown, out: Set<string>) {
  if (typeof value === 'string') {
    if (/^images\/[^\s]+\.(png|jpe?g|webp|svg)$/.test(value)) out.add(value);
  } else if (Array.isArray(value)) value.forEach((v) => imageRefs(v, out));
  else if (value && typeof value === 'object')
    Object.values(value).forEach((v) => imageRefs(v, out));
}

describe('könyvképek', () => {
  for (const book of books)
    it(`${book}: minden hivatkozott kép megvan`, () => {
      const refs = new Set<string>();
      for (const f of readdirSync(`adventures/${book}`).filter((x) => x.endsWith('.json')))
        imageRefs(JSON.parse(readFileSync(`adventures/${book}/${f}`, 'utf8')), refs);
      const missing = [...refs].filter((r) => !existsSync(`adventures/${book}/${r}`));
      expect(missing).toEqual([]);
    });
});
