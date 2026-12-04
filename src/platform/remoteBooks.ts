import { Capacitor, registerPlugin } from '@capacitor/core';
import { z } from 'zod';
import type { Adventure } from './adventure';
import {
  bookCatalogSchema,
  bookCoverPath,
  bookPackagePath,
  combinedBookEngineVersion,
  newestCompatibleBook,
  type BookCatalog,
  type BookRelease,
} from './bookRelease';
import type { CatalogEntry } from './catalog';
import { importAdventure } from './packages';
import { remoteBookStorage, storedBookKey, type StoredContent } from './remoteBookStorage';

const catalogCacheSchema = z.object({
  catalog: bookCatalogSchema,
  fetchedAt: z.number().int().positive(),
});
const catalogBridge = registerPlugin<{
  backgroundCatalog(): Promise<{ base?: string; snapshot?: unknown }>;
}>('ReleaseUpdater');

export async function readAndroidBookCatalog(base: string) {
  if (!Capacitor.isNativePlatform()) return undefined;
  const cached = await catalogBridge.backgroundCatalog().catch(() => undefined);
  return cached?.base === base ? cached.snapshot : undefined;
}

const emptyCatalog: BookCatalog = { version: 1, books: {} };
const catalogKey = 'catalog';
const packageKey = ({ manifest, contentVersion }: BookRelease) =>
  storedBookKey(manifest.id, contentVersion);

async function withRequestTimeout<T>(
  milliseconds: number,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), milliseconds);
  try {
    return await run(controller.signal);
  } finally {
    clearTimeout(timeout);
  }
}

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

  const localBookInfo = new Map<string, Promise<{ cover?: string } | undefined>>();

  function localInfo(release: BookRelease) {
    const key = packageKey(release);
    const previous = localBookInfo.get(key);
    if (previous) return previous;
    const pending = readStored(release)
      .then(
        (book) =>
          book && {
            cover: book.manifest.cover ? book.images?.[book.manifest.cover] : undefined,
          },
      )
      .catch((error: unknown) => {
        localBookInfo.delete(key);
        throw error;
      });
    localBookInfo.set(key, pending);
    return pending;
  }

  function load(release: BookRelease, onProgress?: (bytes: number) => void): Promise<Adventure> {
    const key = packageKey(release);
    const pending = inFlight.get(key);
    if (pending) return pending;
    const promise = (async () => {
      const cached = await readStored(release);
      if (cached) return cached;
      const bytes = await withRequestTimeout(60000, async (signal) => {
        const response = await request(new URL(bookPackagePath(release), base), { signal });
        if (!response.ok || !response.body) throw new Error('Book download failed.');
        const reader = response.body.getReader();
        const buffer = new Uint8Array(release.byteLength);
        let offset = 0;
        try {
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value.length > buffer.length - offset)
              throw new Error('Invalid book download size.');
            buffer.set(value, offset);
            offset += value.length;
            onProgress?.(offset);
          }
        } catch (error) {
          await reader.cancel().catch(() => undefined);
          throw error;
        } finally {
          reader.releaseLock();
        }
        if (offset !== buffer.length) throw new Error('Incomplete book download.');
        return buffer;
      });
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
      localBookInfo.set(
        key,
        Promise.resolve({
          cover: adventure.manifest.cover
            ? adventure.images?.[adventure.manifest.cover]
            : undefined,
        }),
      );
      return adventure;
    })().finally(() => inFlight.delete(key));
    inFlight.set(key, promise);
    return promise;
  }

  let pendingCatalog = Promise.resolve();
  function resolveCatalog(candidate?: unknown) {
    const operation = pendingCatalog.then(async () => {
      const stored = await storage.read(catalogKey);
      const current = catalogCacheSchema.safeParse(stored);
      const incoming = catalogCacheSchema.safeParse(candidate);
      if (
        incoming.success &&
        (!current.success || incoming.data.fetchedAt > current.data.fetchedAt)
      ) {
        await storage.write(catalogKey, incoming.data);
        return incoming.data.catalog;
      }
      if (current.success) return current.data.catalog;
      const legacy = bookCatalogSchema.safeParse(stored);
      return legacy.success ? legacy.data : emptyCatalog;
    });
    pendingCatalog = operation.then(
      () => undefined,
      () => undefined,
    );
    return operation;
  }

  return {
    readCatalog: resolveCatalog,
    async refreshCatalog() {
      const fetchedAt = Date.now();
      const catalog = await withRequestTimeout(12000, async (signal) => {
        const response = await request(new URL('catalog.json', base), {
          cache: 'no-cache',
          signal,
        });
        if (!response.ok) throw new Error('Book catalog unavailable.');
        return bookCatalogSchema.parse(await response.json());
      });
      return resolveCatalog({ catalog, fetchedAt });
    },
    entry(release: BookRelease): CatalogEntry {
      const cover = bookCoverPath(release);
      return {
        manifest: release.manifest,
        version: release.contentVersion,
        coverUrl: cover && new URL(cover, base).href,
        builtIn: false,
        combined: release.minEngineVersion >= combinedBookEngineVersion,
        localCover: async () => (await localInfo(release))?.cover,
        downloadBytes: release.byteLength,
        download: (onProgress) => load(release, onProgress),
        offlineAvailable: async () => Boolean(await localInfo(release)),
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
