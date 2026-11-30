import { z } from 'zod';
import { adventureManifestSchema } from './adventure';

export const bookEngineVersion = 1;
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
