import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { globSync } from 'tinyglobby';
import { describe, expect, it } from 'vitest';
import { bookIdSchema } from '../../src/platform/bookRelease';
import { listBookIds } from '../../tools/lib/goldenTrace';

/** E8.4: a `_` előtagú könyvtárak fejlesztői könyvek, a katalógusba, az APK-ba és a kiadásba nem kerülnek. */
describe('fejlesztői (_ előtagú) könyvek kizárása', () => {
  const root = mkdtempSync(join(tmpdir(), 'adv-'));
  for (const id of ['igazi', '_proba']) {
    mkdirSync(join(root, id, 'images'), { recursive: true });
    for (const f of ['manifest.json', 'nodes.json', 'images/a.jpg'])
      writeFileSync(join(root, id, f), '{}');
  }

  it('a katalógus glob-mintái nem találják el a _ könyvtárakat', () => {
    const source = readFileSync('src/platform/catalogSources.ts', 'utf8');
    const release =
      source.match(
        /const \w+Release = import\.meta\.glob[\s\S]*?\n\);?\n|const \w+Release = import\.meta\.glob[\s\S]*?\}\);\n/g,
      ) ?? [];
    expect(release).toHaveLength(3);
    for (const call of release) expect(call).toContain("'!/adventures/_*/**'");
    expect(source).toContain('import.meta.env.DEV');
    const found = globSync(['*/manifest.json', '*/*.json', '*/images/*', '!_*/**'], { cwd: root });
    expect(found.sort()).toEqual(['igazi/images/a.jpg', 'igazi/manifest.json', 'igazi/nodes.json']);
  });

  it('a könyvazonosító nem kezdődhet _-sel, így a kiadó- és Android-eszközök sem fogadják el', () => {
    expect(bookIdSchema.safeParse('_proba-szoba').success).toBe(false);
    expect(bookIdSchema.safeParse('proba-szoba').success).toBe(true);
  });

  it('az aranytest könyvlistája kihagyja a _ könyvtárakat', () => {
    expect(listBookIds(root)).toEqual(['igazi']);
  });
});
