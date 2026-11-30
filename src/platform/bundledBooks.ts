import type { Adventure } from './adventure';
import { newestCompatibleBook, type BookRelease } from './bookRelease';
import type { CatalogEntry } from './catalog';
import { encodeImage } from './packages';
import { remoteBookStorage, storedBookKey, type ArchivedBook } from './remoteBookStorage';

export function remoteEditionOfBundledBook(
  entry: CatalogEntry,
  editions: readonly BookRelease[],
): BookRelease | undefined {
  const bundledPosition = editions.findIndex(
    ({ contentVersion }) => contentVersion === entry.version,
  );
  return bundledPosition > 0 ? newestCompatibleBook(editions.slice(0, bundledPosition)) : undefined;
}

export async function archiveBundledBook(entry: CatalogEntry, adventure: Adventure) {
  if (!entry.builtIn || !entry.version) return;
  const key = storedBookKey(entry.manifest.id, entry.version);
  if (await remoteBookStorage.hasArchive(key)) return;
  const images = Object.fromEntries(
    await Promise.all(
      Object.entries(adventure.images).map(async ([path, url]) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Unable to retain bundled image: ' + path);
        return [path, await encodeImage(await response.blob())];
      }),
    ),
  );
  const coverUrl = adventure.manifest.cover ? images[adventure.manifest.cover] : undefined;
  await remoteBookStorage.archive(
    { manifest: entry.manifest, version: entry.version, coverUrl },
    { ...adventure, images },
  );
}

export function archivedBookEntry({ manifest, version, coverUrl }: ArchivedBook): CatalogEntry {
  return {
    manifest,
    version,
    coverUrl,
    builtIn: false,
    offlineAvailable: async () => true,
    async load() {
      const record = await remoteBookStorage.read(storedBookKey(manifest.id, version));
      if (!record || !('content' in record)) throw new Error('Archived edition is unavailable.');
      return record;
    },
  };
}
