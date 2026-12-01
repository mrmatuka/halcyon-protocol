// @vitest-environment node
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import {
  bookCatalogSchema,
  bookCoverPath,
  bookPackagePath,
  newestCompatibleBook,
} from '../../src/platform/bookRelease';
import {
  buildBookRelease,
  publishBook,
  publishBookSnapshot,
} from '../../tools/lib/bookPublication';

it('keeps previous editions and advances the catalog only after all assets are published', async () => {
  const root = await mkdtemp(join(tmpdir(), 'kalandpolc-publish-'));
  const id = 'csendes-jel';
  const source = join(root, 'source');
  const output = join(root, 'published');
  const index = join(output, 'catalog.json');
  try {
    await cp(resolve('adventures', id), source, { recursive: true });
    const first = await publishBook(source, output, id, 1);
    const firstIndex = await readFile(index, 'utf8');
    const original = await readFile(join(output, bookPackagePath(first)));
    expect(await publishBook(source, output, id, 1)).toEqual(first);
    expect(await readFile(index, 'utf8')).toBe(firstIndex);

    const manifestPath = join(source, 'manifest.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    manifest.title.hu += ' – új kiadás';
    await writeFile(manifestPath, JSON.stringify(manifest));
    const second = await publishBook(source, output, id, 2);
    const secondIndex = await readFile(index, 'utf8');
    const editions = bookCatalogSchema.parse(JSON.parse(secondIndex)).books[id];
    expect(editions).toEqual([second, first]);
    expect(newestCompatibleBook(editions, 1)).toEqual(first);
    expect(newestCompatibleBook(editions, 2)).toEqual(second);
    expect(await readFile(join(output, bookPackagePath(first)))).toEqual(original);

    expect(
      bookCatalogSchema.safeParse({ version: 1, books: { 'foreign-id': editions } }).success,
    ).toBe(false);
    expect(
      bookCatalogSchema.safeParse({ version: 1, books: { [id]: [first, first] } }).success,
    ).toBe(false);
    manifest.title.hu += ' – sikertelen kiadás';
    await writeFile(manifestPath, JSON.stringify(manifest));
    const unpublished = await buildBookRelease(source, id, 2);
    const coverPath = bookCoverPath(unpublished.release);
    if (!coverPath) throw new Error('Missing fixture cover');
    await mkdir(join(output, coverPath), { recursive: true });
    await expect(publishBook(source, output, id, 2)).rejects.toThrow();
    expect(await readFile(index, 'utf8')).toBe(secondIndex);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}, 20_000);

it('publishes the whole APK snapshot only when every edition matches', async () => {
  const root = await mkdtemp(join(tmpdir(), 'kalandpolc-publish-snapshot-'));
  const output = join(root, 'published');
  const index = join(output, 'catalog.json');
  try {
    const ids = ['csendes-jel', 'lantern-keeper'];
    const books = Object.fromEntries(
      await Promise.all(
        ids.map(async (id) => {
          const { release } = await buildBookRelease(resolve('adventures', id), id);
          return [id, release.contentVersion];
        }),
      ),
    );

    await expect(
      publishBookSnapshot('adventures', output, {
        version: 1,
        books: { ...books, 'lantern-keeper': '0'.repeat(64) },
      }),
    ).rejects.toThrow('APK snapshot differs from the selected edition of lantern-keeper');
    await expect(readFile(index)).rejects.toMatchObject({ code: 'ENOENT' });

    const snapshot = { version: 1, books };
    await publishBookSnapshot('adventures', output, snapshot);
    const first = await readFile(index, 'utf8');
    const catalog = bookCatalogSchema.parse(JSON.parse(first));
    expect(Object.keys(catalog.books)).toEqual(ids);
    for (const id of ids) {
      expect(catalog.books[id][0].contentVersion).toBe(books[id]);
      expect((await readFile(join(output, bookPackagePath(catalog.books[id][0])))).length).toBe(
        catalog.books[id][0].byteLength,
      );
    }
    await publishBookSnapshot('adventures', output, snapshot);
    expect(await readFile(index, 'utf8')).toBe(first);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}, 20_000);
