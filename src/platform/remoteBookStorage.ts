import type { Adventure } from './adventure';
import type { BookCatalog } from './bookRelease';

export type StoredContent = Adventure | BookCatalog;

async function contentTransaction<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('kalandpolc-published-books', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('content');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('content', mode);
      const request = work(transaction.objectStore('content'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? request.error);
    });
  } finally {
    db.close();
  }
}

export const remoteBookStorage = {
  read: (key: string) =>
    contentTransaction<StoredContent | undefined>('readonly', (store) => store.get(key)),
  write: (key: string, value: StoredContent) =>
    contentTransaction('readwrite', (store) => store.put(value, key)),
};
