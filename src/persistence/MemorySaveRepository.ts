import { LocalStorageSaveRepository } from './localStorageSaveRepository';

export function temporarySaveRepository() {
  const entries = new Map<string, string>();
  return new LocalStorageSaveRepository({
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
    removeItem: (key) => {
      entries.delete(key);
    },
  });
}
