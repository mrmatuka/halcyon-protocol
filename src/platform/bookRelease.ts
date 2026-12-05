import { z } from 'zod';
import { adventureManifestSchema } from './adventure';

/** Az app által lejátszható legnagyobb könyvmotor-verzió. 2: fejezetes (`chapters.json`) könyvek; 3: nyomozás; 4: időhurok. */
export const bookEngineVersion = 4;
/** A csak story (`nodes.json`-os) könyvek minimális motorverziója: változatlanul 1, így a régi appok is látják. */
export const storyBookEngineVersion = 1;
/** A fejezetes könyvek minimális motorverziója. */
export const combinedBookEngineVersion = 2;
/** A nyomozás (`deduction`) motor minimális motorverziója. */
export const deductionBookEngineVersion = 3;
/** Az időhurok (`town` + `loop`) motor minimális motorverziója. */
export const townBookEngineVersion = 4;
/**
 * Fejezetmotor → a lejátszásához szükséges legkisebb app-motorverzió. Minden új motor saját verziót kap, így a
 * katalógus (amely szigorú séma miatt nem bővíthető) a `minEngineVersion`-ből a könyv típusát is ismeri.
 */
export const engineVersionFor: Readonly<Record<string, number>> = {
  story: 1,
  exploration: combinedBookEngineVersion,
  deduction: deductionBookEngineVersion,
  town: townBookEngineVersion,
};

/** A könyv típusa a polc címkéjéhez. */
export type BookType = 'story' | 'exploration' | 'deduction' | 'timeloop';

/** A típusok polcsorrendje és felirata (polccímke és típusszűrő). */
export const bookTypes: readonly BookType[] = ['story', 'exploration', 'deduction', 'timeloop'];
export const bookTypeLabels: Record<BookType, { hu: string; en: string }> = {
  story: { hu: 'Lapozós', en: 'Gamebook' },
  exploration: { hu: 'Felfedezős kaland', en: 'Exploration adventure' },
  deduction: { hu: 'Nyomozás', en: 'Detective case' },
  timeloop: { hu: 'Időhurok', en: 'Time loop' },
};

export function bookTypeForEngineVersion(minEngineVersion: number): BookType {
  if (minEngineVersion >= townBookEngineVersion) return 'timeloop';
  if (minEngineVersion >= deductionBookEngineVersion) return 'deduction';
  if (minEngineVersion >= combinedBookEngineVersion) return 'exploration';
  return 'story';
}

export function bookTypeForEngines(engines: readonly string[]): BookType {
  return bookTypeForEngineVersion(Math.max(1, ...engines.map((e) => engineVersionFor[e] ?? 1)));
}
export const bookPackageLimit = 32 * 1024 * 1024;
export const bookIdSchema = adventureManifestSchema.shape.id;
export const bookDigestSchema = z.string().regex(/^[a-f0-9]{64}$/);

export const bookReleaseSchema = z
  .strictObject({
    manifest: adventureManifestSchema,
    contentVersion: bookDigestSchema,
    minEngineVersion: z.number().int().positive(),
    byteLength: z.number().int().positive().max(bookPackageLimit),
    coverVersion: bookDigestSchema.optional(),
  })
  .refine(({ manifest, coverVersion }) => Boolean(manifest.cover) === Boolean(coverVersion));

export const bookCatalogSchema = z
  .strictObject({
    version: z.literal(1),
    books: z.record(bookIdSchema, z.array(bookReleaseSchema).min(1)),
  })
  .refine(({ books }) =>
    Object.entries(books).every(
      ([id, editions]) =>
        editions.every(({ manifest }) => manifest.id === id) &&
        new Set(editions.map(({ contentVersion }) => contentVersion)).size === editions.length,
    ),
  );

export type BookRelease = z.infer<typeof bookReleaseSchema>;
export type BookCatalog = z.infer<typeof bookCatalogSchema>;

export function newestCompatibleBook(editions: readonly BookRelease[], engine = bookEngineVersion) {
  return editions.find(({ minEngineVersion }) => minEngineVersion <= engine);
}

function releaseDirectory({ manifest, contentVersion }: BookRelease) {
  return `books/${manifest.id}/${contentVersion}`;
}

export function bookPackagePath(release: BookRelease) {
  return releaseDirectory(release) + '/book.zip';
}

export function bookCoverPath(release: BookRelease) {
  return release.manifest.cover && releaseDirectory(release) + '/' + release.manifest.cover;
}
