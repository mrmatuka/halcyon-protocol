import type { Adventure, AdventureManifest } from './adventure';
import type { BookCatalog } from './bookRelease';

export type StoredContent = Adventure | BookCatalog | { catalog: BookCatalog; fetchedAt: number };
export interface ArchivedBook {
  manifest: AdventureManifest;
  version: string;
  coverUrl?: string;
}

export function storedBookKey(id: string, version: string) {
  return `book:${id}:${version}`;
}

async function transaction<T>(
  stores: string[],
  mode: IDBTransactionMode,
  work: (transaction: IDBTransaction) => IDBRequest<T>,
): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('kalandpolc-published-books', 2);
    request.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 1) request.result.createObjectStore('content');
      request.result.createObjectStore('archived');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const current = db.transaction(stores, mode);
      const request = work(current);
      current.oncomplete = () => resolve(request.result);
      current.onabort = () => reject(current.error ?? request.error);
    });
  } finally {
    db.close();
  }
}

export const remoteBookStorage = {
  read: (key: string) =>
    transaction<StoredContent | undefined>(['content'], 'readonly', (tx) =>
      tx.objectStore('content').get(key),
    ),
  write: (key: string, value: StoredContent) =>
    transaction(['content'], 'readwrite', (tx) => tx.objectStore('content').put(value, key)),
  archived: () =>
    transaction<ArchivedBook[]>(['archived'], 'readonly', (tx) =>
      tx.objectStore('archived').getAll(),
    ),
  hasArchive: async (key: string) =>
    Boolean(
      await transaction(['archived'], 'readonly', (tx) => tx.objectStore('archived').getKey(key)),
    ),
  archive: (book: ArchivedBook, adventure: Adventure) => {
    const key = storedBookKey(book.manifest.id, book.version);
    return transaction(['content', 'archived'], 'readwrite', (tx) => {
      tx.objectStore('content').put(adventure, key);
      return tx.objectStore('archived').put(book, key);
    });
  },
};
