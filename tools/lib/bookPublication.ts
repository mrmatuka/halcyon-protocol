import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { zipSync, type Zippable } from 'fflate';
import { z } from 'zod';
import { imagePath, parseAdventure, parseCombinedAdventure } from '../../src/platform/adventure';
import {
  bookCatalogSchema,
  bookCoverPath,
  bookDigestSchema,
  bookIdSchema,
  combinedBookEngineVersion,
  engineVersionFor,
  storyBookEngineVersion,
  bookPackageLimit,
  bookPackagePath,
  bookReleaseSchema,
  type BookCatalog,
} from '../../src/platform/bookRelease';

export const androidBookSnapshotPath = 'content/android-books.json';
export const androidBookSnapshotSchema = z
  .strictObject({
    version: z.literal(1),
    books: z.record(bookIdSchema, bookDigestSchema),
  })
  .refine(({ books }) => Object.keys(books).length > 0);

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const jsonNames = [
  'manifest',
  'heroes',
  'items',
  'nodes',
  'illustrations',
  'translations',
] as const;

async function readOptional(path: string) {
  try {
    return await readFile(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

const parseJsonFile = (bytes: Buffer) => JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, ''));

export async function buildBookRelease(
  directory: string,
  id: string,
  minEngineVersion = storyBookEngineVersion,
) {
  const files = new Map<string, Buffer>();
  const images = await readdir(join(directory, 'images'), { withFileTypes: true }).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return [];
      throw error;
    },
  );
  const imagePaths = Object.fromEntries(
    images
      .filter((entry) => entry.isFile() && imagePath.safeParse('images/' + entry.name).success)
      .map(({ name }) => ['images/' + name, join(directory, 'images', name)]),
  );
  const chaptersBytes = await readOptional(join(directory, 'chapters.json'));
  let book: { manifest: { id: string; cover?: string }; images: Record<string, string> };
  if (chaptersBytes) {
    // Fejezetes (több motoros) könyv: csak ezek a fájlok kerülnek a csomagba (az `answers.json` soha).
    const chapters = parseJsonFile(chaptersBytes) as {
      chapters: Array<{ file: string; engine?: string }>;
    };
    files.set('chapters.json', chaptersBytes);
    const names = [...jsonNames.filter((n) => n !== 'nodes' && n !== 'illustrations')];
    const raw: Record<string, unknown> = {};
    for (const name of names) {
      const bytes = await readOptional(join(directory, name + '.json'));
      if (bytes) {
        files.set(name + '.json', bytes);
        raw[name] = parseJsonFile(bytes);
      }
    }
    const chapterFiles: Record<string, unknown> = {};
    for (const { file } of chapters.chapters) {
      if (!/^[A-Za-z0-9_-]+\.json$/.test(file))
        throw new Error('Invalid chapter file name: ' + file);
      const bytes = await readFile(join(directory, file));
      files.set(file, bytes);
      chapterFiles[file] = parseJsonFile(bytes);
    }
    book = await parseCombinedAdventure(
      {
        manifest: raw.manifest,
        heroes: raw.heroes ?? [],
        items: raw.items ?? [],
        chapters,
        chapterFiles,
        translations: raw.translations,
      },
      imagePaths,
    );
    minEngineVersion = Math.max(
      minEngineVersion,
      combinedBookEngineVersion,
      ...chapters.chapters.map(
        (c) => engineVersionFor[(c as { engine?: string }).engine ?? ''] ?? Infinity,
      ),
    );
    if (!Number.isFinite(minEngineVersion)) throw new Error('Ismeretlen motor a fejezetek között.');
  } else {
    const json = Object.fromEntries(
      await Promise.all(
        jsonNames.map(async (name) => {
          const path = name + '.json';
          const bytes = await readOptional(join(directory, path));
          if (bytes) files.set(path, bytes);
          return [name, bytes && parseJsonFile(bytes)];
        }),
      ),
    );
    const { manifest, heroes, items, nodes, illustrations, translations } = json;
    book = parseAdventure(
      { manifest, heroes, items, nodes, illustrations, translations },
      imagePaths,
    );
  }
  if (book.manifest.id !== id) throw new Error('Book folder and manifest ID differ.');
  for (const [path, file] of Object.entries(book.images)) {
    const bytes = await readFile(file);
    if (!bytes.length || bytes.length > 8 * 1024 * 1024)
      throw new Error('Invalid image size: ' + path);
    files.set(path, bytes);
  }
  if ([...files.values()].reduce((size, bytes) => size + bytes.length, 0) > bookPackageLimit) {
    throw new Error('Uncompressed book exceeds 32 MiB.');
  }
  const input: Zippable = {};
  for (const path of [...files.keys()].sort()) {
    const bytes = files.get(path)!;
    input[path] = path.startsWith('images/') ? [bytes, { level: 0 }] : bytes;
  }
  const archive = zipSync(input, { level: 6, mtime: new Date(2000, 0, 1) });
  const cover = book.manifest.cover ? files.get(book.manifest.cover) : undefined;
  const release = bookReleaseSchema.parse({
    manifest: book.manifest,
    contentVersion: sha256(archive),
    minEngineVersion,
    byteLength: archive.length,
    coverVersion: cover && sha256(cover),
  });
  return { release, archive, cover, paths: Object.keys(input) };
}

async function writeImmutable(path: string, bytes: Uint8Array) {
  await mkdir(dirname(path), { recursive: true });
  const previous = await readOptional(path);
  if (previous) {
    if (!previous.equals(bytes)) throw new Error('Published bytes differ: ' + path);
  } else {
    await writeFile(path, bytes, { flag: 'wx' });
  }
}

async function publishReleases(
  output: string,
  books: Awaited<ReturnType<typeof buildBookRelease>>[],
) {
  const index = join(output, 'catalog.json');
  const previous = await readOptional(index);
  const catalog: BookCatalog = previous
    ? bookCatalogSchema.parse(JSON.parse(previous.toString('utf8')))
    : { version: 1, books: {} };
  let updated = false;

  for (const { release, archive, cover } of books) {
    const id = release.manifest.id;
    const editions = Object.hasOwn(catalog.books, id) ? catalog.books[id] : [];
    const existing = editions.find(
      ({ contentVersion }) => contentVersion === release.contentVersion,
    );
    if (existing && existing.minEngineVersion !== release.minEngineVersion) {
      throw new Error('An existing edition has a different engine requirement.');
    }
    await writeImmutable(join(output, bookPackagePath(release)), archive);
    const coverPath = bookCoverPath(release);
    if (cover && coverPath) await writeImmutable(join(output, coverPath), cover);
    if (!existing) {
      catalog.books = { ...catalog.books, [id]: [release, ...editions] };
      updated = true;
    }
  }

  if (updated) {
    const next = bookCatalogSchema.parse(catalog);
    await writeFile(index + '.tmp', JSON.stringify(next, null, 2) + '\n');
    await rename(index + '.tmp', index);
  }
  return books.map(({ release }) => release);
}

export async function publishBook(directory: string, output: string, id: string, engine: number) {
  const book = await buildBookRelease(directory, id, engine);
  const [release] = await publishReleases(output, [book]);
  return release;
}

export async function publishBookSnapshot(directory: string, output: string, snapshot: unknown) {
  const { books } = androidBookSnapshotSchema.parse(snapshot);
  const selected = await Promise.all(
    Object.entries(books)
      .sort(([first], [second]) => first.localeCompare(second))
      .map(async ([id, digest]) => {
        const book = await buildBookRelease(join(directory, id), id);
        if (book.release.contentVersion !== digest) {
          throw new Error('APK snapshot differs from the selected edition of ' + id);
        }
        return book;
      }),
  );
  return publishReleases(output, selected);
}
