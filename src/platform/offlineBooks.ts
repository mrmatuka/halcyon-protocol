import type { CatalogEntry } from './catalog';

type Asset = {
  file: string;
  src?: string;
  imports?: string[];
  dynamicImports?: string[];
  css?: string[];
  assets?: string[];
};
const prefix = 'kalandpolc-book:';
const cacheName = (id: string) => prefix + id;

export function supportsOfflineBooks() {
  return navigator.serviceWorker !== undefined && typeof caches !== 'undefined';
}

export async function offlineBookAvailable(id: string) {
  if (!supportsOfflineBooks()) return false;
  const base = new URL(import.meta.env.BASE_URL, location.origin);
  return Boolean(await caches.match(base.href, { cacheName: cacheName(id) }));
}

export async function removeOfflineBook(id: string) {
  await caches.delete(cacheName(id));
}

export async function downloadOfflineBook(entry: CatalogEntry) {
  const base = new URL(import.meta.env.BASE_URL, location.origin);
  await navigator.serviceWorker.register(new URL('offline-worker.js', base));
  await navigator.serviceWorker.ready;
  const manifestUrl = new URL('asset-manifest.json', base);
  const response = await fetch(manifestUrl);
  if (!response.ok) throw new Error('The deployed asset manifest is unavailable.');
  const manifest = (await response.json()) as Record<string, Asset>;
  const adventure = await entry.load();
  const visited = new Set<string>();
  const urls = new Set<string>([base.href, manifestUrl.href]);
  const add = (path: string) => {
    const url = new URL(path, base);
    if (url.href.startsWith(base.href)) urls.add(url.href);
  };
  function visit(key: string) {
    const chunk = manifest[key];
    if (!chunk || visited.has(key)) return;
    visited.add(key);
    add(chunk.file);
    chunk.css?.forEach(add);
    chunk.assets?.filter((path) => !/\.(png|jpe?g|webp)$/i.test(path)).forEach(add);
    chunk.imports?.forEach(visit);
    // Lazy app screens (Settings, Help, Editor, ...) must work offline too.
    if (key === 'index.html') {
      chunk.dynamicImports
        ?.filter((child) => manifest[child]?.src?.startsWith('src/'))
        .forEach(visit);
    }
  }
  Object.entries(manifest).forEach(([key, asset]) => {
    const source = asset.src ?? key;
    if (
      key === 'index.html' ||
      source.startsWith(`adventures/${entry.manifest.id}/`) ||
      /^adventures\/[^/]+\/images\/cover\./.test(source) ||
      (source.startsWith('src/platform/') && /\.(png|webp)$/.test(source))
    )
      visit(key);
  });
  Object.values(adventure.images).forEach(add);
  if (entry.coverUrl) add(entry.coverUrl);
  [
    'manifest.webmanifest',
    'manifest.en.webmanifest',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-maskable-512.png',
  ].forEach(add);
  const name = cacheName(entry.manifest.id);
  const existing = await caches.has(name);
  const cache = await caches.open(name);
  try {
    await cache.addAll([...urls].map((url) => new Request(url, { cache: 'reload' })));
  } catch (error) {
    if (!existing) await caches.delete(name);
    throw error;
  }
}
