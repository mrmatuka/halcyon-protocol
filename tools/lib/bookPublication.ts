import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { zipSync, type Zippable } from 'fflate';
import { imagePath, parseAdventure } from '../../src/platform/adventure';
import {
  bookCatalogSchema,
  bookCoverPath,
  bookEngineVersion,
  bookPackageLimit,
  bookPackagePath,
  bookReleaseSchema,
  type BookCatalog,
} from '../../src/platform/bookRelease';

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

export async function buildBookRelease(
  directory: string,
  id: string,
  minEngineVersion = bookEngineVersion,
) {
  const files = new Map<string, Buffer>();
  const json = Object.fromEntries(
    await Promise.all(
      jsonNames.map(async (name) => {
        const path = name + '.json';
        const bytes = await readOptional(join(directory, path));
        if (bytes) files.set(path, bytes);
        return [name, bytes && JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, ''))];
      }),
    ),
  );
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
  const { manifest, heroes, items, nodes, illustrations, translations } = json;
  const book = parseAdventure(
    { manifest, heroes, items, nodes, illustrations, translations },
    imagePaths,
  );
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

export async function publishBook(directory: string, output: string, id: string, engine: number) {
  const { release, archive, cover } = await buildBookRelease(directory, id, engine);
  const index = join(output, 'catalog.json');
  const previous = await readOptional(index);
  const catalog: BookCatalog = previous
    ? bookCatalogSchema.parse(JSON.parse(previous.toString('utf8')))
    : { version: 1, books: {} };
  const editions = Object.hasOwn(catalog.books, id) ? catalog.books[id] : [];
  const existing = editions.find(({ contentVersion }) => contentVersion === release.contentVersion);
  if (existing && existing.minEngineVersion !== engine) {
    throw new Error('An existing edition has a different engine requirement.');
  }
  await writeImmutable(join(output, bookPackagePath(release)), archive);
  const coverPath = bookCoverPath(release);
  if (cover && coverPath) await writeImmutable(join(output, coverPath), cover);
  if (!existing) {
    const next = bookCatalogSchema.parse({
      version: 1,
      books: { ...catalog.books, [id]: [release, ...editions] },
    });
    await writeFile(index + '.tmp', JSON.stringify(next, null, 2) + '\n');
    await rename(index + '.tmp', index);
  }
  return release;
}
