import type { Adventure } from './adventure';
import {
  bookCatalogSchema,
  bookCoverPath,
  bookPackagePath,
  newestCompatibleBook,
  type BookCatalog,
  type BookRelease,
} from './bookRelease';
import type { CatalogEntry } from './catalog';
import { importAdventure } from './packages';
import { remoteBookStorage, storedBookKey, type StoredContent } from './remoteBookStorage';

const emptyCatalog: BookCatalog = { version: 1, books: {} };
const catalogKey = 'catalog';
const packageKey = ({ manifest, contentVersion }: BookRelease) =>
  storedBookKey(manifest.id, contentVersion);

export function remoteBooks(
  rawBase: string,
  storage: {
    read(key: string): Promise<StoredContent | undefined>;
    write(key: string, value: StoredContent): Promise<unknown>;
  } = remoteBookStorage,
  request: typeof fetch = fetch,
  parsePackage = importAdventure,
) {
  const base = new URL(rawBase);
  if (base.protocol !== 'https:' || !base.pathname.endsWith('/') || base.search || base.hash) {
    throw new Error('Book catalog must be an HTTPS directory.');
  }
  const inFlight = new Map<string, Promise<Adventure>>();
  const readStored = async (release: BookRelease) => {
    const stored = await storage.read(packageKey(release));
    if (stored && 'content' in stored && stored.manifest.id === release.manifest.id) return stored;
  };

  function load(release: BookRelease): Promise<Adventure> {
    const key = packageKey(release);
    const pending = inFlight.get(key);
    if (pending) return pending;
    const promise = (async () => {
      const cached = await readStored(release);
      if (cached) return cached;
      const response = await request(new URL(bookPackagePath(release), base), {
        signal: AbortSignal.timeout(60000),
      });
      if (!response.ok || !response.body) throw new Error('Book download failed.');
      const reader = response.body.getReader();
      const bytes = new Uint8Array(release.byteLength);
      let offset = 0;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value.length > bytes.length - offset) throw new Error('Invalid book download size.');
          bytes.set(value, offset);
          offset += value.length;
        }
      } catch (error) {
        await reader.cancel().catch(() => undefined);
        throw error;
      } finally {
        reader.releaseLock();
      }
      if (offset !== bytes.length) throw new Error('Incomplete book download.');
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      const digest = Array.from(new Uint8Array(hash), (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join('');
      if (digest !== release.contentVersion) throw new Error('Book integrity check failed.');

      const adventure = await parsePackage(new Blob([bytes]));
      if (
        adventure.manifest.id !== release.manifest.id ||
        adventure.manifest.version !== release.manifest.version
      ) {
        throw new Error('Book package does not match the catalog.');
      }
      await storage.write(key, adventure);
      return adventure;
    })().finally(() => inFlight.delete(key));
    inFlight.set(key, promise);
    return promise;
  }

  return {
    async readCatalog() {
      const data = bookCatalogSchema.safeParse(await storage.read(catalogKey));
      return data.success ? data.data : emptyCatalog;
    },
    async refreshCatalog() {
      const response = await request(new URL('catalog.json', base), {
        cache: 'no-cache',
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error('Book catalog unavailable.');
      const catalog = bookCatalogSchema.parse(await response.json());
      await storage.write(catalogKey, catalog);
      return catalog;
    },
    entry(release: BookRelease): CatalogEntry {
      const cover = bookCoverPath(release);
      return {
        manifest: release.manifest,
        version: release.contentVersion,
        coverUrl: cover && new URL(cover, base).href,
        builtIn: false,
        offlineAvailable: async () => Boolean(await readStored(release)),
        load: () => load(release),
      };
    },
  };
}

export function releasedBooks(catalog: BookCatalog) {
  return Object.values(catalog.books).flatMap((releases) => {
    const current = newestCompatibleBook(releases);
    return current ? [current] : [];
  });
}
