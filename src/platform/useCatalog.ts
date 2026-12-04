import { useEffect, useMemo, useState } from 'react';
import { androidBuild } from './environment';
import type { Adventure } from './adventure';
import { builtInCatalog, importedCatalogEntry } from './catalog';
import { readAndroidBookCatalog, releasedBooks, remoteBooks } from './remoteBooks';
import { bookEngineVersion, type BookCatalog } from './bookRelease';
import { archivedBookEntry, remoteEditionOfBundledBook } from './bundledBooks';
import { remoteBookStorage, type ArchivedBook } from './remoteBookStorage';
import { listImportedAdventures } from './packages';
import { migrateBundledBookSaves, migrateSilentSignalSaves } from './saves';

export const builtIn = builtInCatalog();
const catalogUrl = import.meta.env.VITE_BOOK_CATALOG_URL as string | undefined;
const remote = androidBuild && catalogUrl ? remoteBooks(catalogUrl) : undefined;
const bundledIds = new Set(builtIn.map(({ manifest }) => manifest.id));

/** Built-in, remote and imported books, plus the loading of the stored catalog. */
export function useCatalog() {
  const [imported, setImported] = useState<Adventure[]>([]);
  const [archived, setArchived] = useState<ArchivedBook[]>([]);
  const [remoteCatalog, setRemoteCatalog] = useState<BookCatalog>({ version: 1, books: {} });
  const [editorStorageError, setEditorStorageError] = useState('');
  const [ready, setReady] = useState(false);
  const adventures = useMemo(
    () => [
      ...builtIn.map((entry) => {
        if (!remote) return entry;
        const edition = remoteEditionOfBundledBook(
          entry,
          remoteCatalog.books[entry.manifest.id] ?? [],
        );
        return edition ? remote.entry(edition) : entry;
      }),
      ...(remote
        ? releasedBooks(remoteCatalog)
            .filter(({ manifest }) => !bundledIds.has(manifest.id))
            .map(remote.entry)
        : []),
      ...imported
        .filter((entry) => !builtIn.some((built) => built.manifest.id === entry.manifest.id))
        .map(importedCatalogEntry),
    ],
    [imported, remoteCatalog],
  );
  const progressEntries = useMemo(() => {
    if (!androidBuild) return adventures;
    const entries = [
      ...adventures,
      ...builtIn,
      ...archived.map(archivedBookEntry),
      ...(remote
        ? Object.values(remoteCatalog.books)
            .flat()
            .filter(({ minEngineVersion }) => minEngineVersion <= bookEngineVersion)
            .map(remote.entry)
        : []),
    ];
    const seen = new Set<string>();
    return entries.filter(({ manifest, version }) => {
      const key = manifest.id + ':' + (version ?? '');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [adventures, archived, remoteCatalog]);

  useEffect(() => {
    let active = true;
    const readStoredCatalog = async () => {
      if (!remote || !catalogUrl) return;
      const background = await readAndroidBookCatalog(catalogUrl);
      const stored = await remote.readCatalog(background).catch(() => undefined);
      if (active && stored) setRemoteCatalog(stored);
    };
    const resumeCatalog = () => {
      if (document.visibilityState === 'visible') void readStoredCatalog();
    };
    document.addEventListener('visibilitychange', resumeCatalog);
    void Promise.resolve()
      .then(async () => {
        migrateSilentSignalSaves();
        if (androidBuild) {
          for (const { manifest, version } of builtIn) {
            if (version) migrateBundledBookSaves(manifest.id, version);
          }
          const copies = await remoteBookStorage.archived().catch(() => []);
          if (active) setArchived(copies);
        }
        if (remote) {
          await readStoredCatalog();
          void remote
            .refreshCatalog()
            .then((catalog) => {
              if (active) setRemoteCatalog(catalog);
            })
            .catch(() => undefined);
        }
        return androidBuild ? [] : listImportedAdventures();
      })
      .then((entries) => {
        if (active) setImported(entries);
      })
      .catch((err: unknown) => {
        if (active) setEditorStorageError(String(err));
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', resumeCatalog);
    };
  }, []);

  return { adventures, progressEntries, ready, editorStorageError, setImported };
}
