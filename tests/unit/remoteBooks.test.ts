// @vitest-environment node
import { createHash } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import manifestFixture from '../../adventures/lantern-keeper/manifest.json';
import { adventureManifestSchema, type Adventure } from '../../src/platform/adventure';
import { bookCatalogSchema } from '../../src/platform/bookRelease';
import type { StoredContent } from '../../src/platform/remoteBookStorage';
import { remoteBooks } from '../../src/platform/remoteBooks';

it('times out a catalog request on WebViews without AbortSignal.timeout', async () => {
  vi.useFakeTimers();
  const nativeTimeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
    throw new TypeError('AbortSignal.timeout is unavailable');
  });
  try {
    const storage = { read: vi.fn(), write: vi.fn() };
    const request = vi.fn<typeof fetch>(
      (_, options) =>
        new Promise((_, reject) => {
          options?.signal?.addEventListener('abort', () => reject(new Error('Request aborted')));
        }),
    );
    const books = remoteBooks('https://example.test/books/', storage, request);
    await Promise.all([
      expect(books.refreshCatalog()).rejects.toThrow('Request aborted'),
      vi.advanceTimersByTimeAsync(12000),
    ]);
    expect(storage.write).not.toHaveBeenCalled();
  } finally {
    nativeTimeout.mockRestore();
    vi.useRealTimers();
  }
});

it('rejects unfinished and corrupted packages, retries, and opens a verified cached edition offline', async () => {
  const manifest = adventureManifestSchema.parse(manifestFixture);
  const bytes = new Uint8Array([1, 2, 3]);
  const release = {
    manifest,
    contentVersion: createHash('sha256').update(bytes).digest('hex'),
    minEngineVersion: 1,
    byteLength: bytes.length,
    coverVersion: manifest.cover ? 'b'.repeat(64) : undefined,
  };
  const catalog = bookCatalogSchema.parse({ version: 1, books: { [manifest.id]: [release] } });
  const cache = new Map<string, StoredContent>();
  const request = vi.fn<typeof fetch>();
  const storage = {
    read: async (key: string) => cache.get(key),
    write: async (key: string, value: StoredContent) => {
      cache.set(key, value);
    },
  };
  const parse = vi.fn().mockResolvedValue({ manifest, content: {} } as Adventure);
  const base = 'https://example.test/books/';
  const books = remoteBooks(base, storage, request, parse);
  const entry = books.entry(release);
  request.mockResolvedValueOnce(Response.json(catalog));
  expect(await books.refreshCatalog()).toEqual(catalog);
  request.mockResolvedValueOnce(new Response(new Uint8Array([1])));
  await expect(entry.load()).rejects.toThrow('Incomplete');
  expect(await entry.offlineAvailable?.()).toBe(false);
  request.mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 4])));
  await expect(entry.load()).rejects.toThrow('integrity');
  expect(parse).not.toHaveBeenCalled();
  request.mockResolvedValueOnce(new Response(bytes));
  await expect(Promise.all([entry.load(), entry.load()])).resolves.toHaveLength(2);
  expect(parse).toHaveBeenCalledTimes(1);
  expect(await entry.offlineAvailable?.()).toBe(true);
  request.mockRejectedValue(new Error('Offline'));
  const restarted = remoteBooks(base, storage, request, parse);
  await expect(restarted.refreshCatalog()).rejects.toThrow('Offline');
  expect(await restarted.readCatalog()).toEqual(catalog);
  expect((await restarted.entry(release).load()).manifest.id).toBe(manifest.id);
  expect(request).toHaveBeenCalledTimes(5);
});

it('uses a newer validated Android background catalog offline and keeps the last good catalog', async () => {
  const manifest = adventureManifestSchema.parse(manifestFixture);
  const oldCatalog = { version: 1, books: {} };
  const catalog = bookCatalogSchema.parse({
    version: 1,
    books: {
      [manifest.id]: [
        {
          manifest,
          contentVersion: 'a'.repeat(64),
          minEngineVersion: 1,
          byteLength: 10,
          coverVersion: manifest.cover ? 'b'.repeat(64) : undefined,
        },
      ],
    },
  });
  const cache = new Map<string, StoredContent>();
  const storage = {
    read: async (key: string) => cache.get(key),
    write: async (key: string, value: StoredContent) => {
      cache.set(key, value);
    },
  };
  const request = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(oldCatalog));
  const books = remoteBooks('https://example.test/books/', storage, request);
  const stale = Date.now() - 60_000;
  await books.refreshCatalog();

  expect(await books.readCatalog({ catalog, fetchedAt: stale })).toEqual(oldCatalog);
  expect(await books.readCatalog({ catalog, fetchedAt: Date.now() + 1_000 })).toEqual(catalog);
  expect(await books.readCatalog({ catalog: {}, fetchedAt: Date.now() + 2_000 })).toEqual(catalog);
  expect(await books.readCatalog()).toEqual(catalog);
  expect(request).toHaveBeenCalledTimes(1);
});
