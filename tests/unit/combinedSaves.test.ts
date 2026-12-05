import { beforeEach, describe, expect, it } from 'vitest';
import { readBookFiles } from '../../tools/lib/bookTools';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import { startBook } from '../../src/engine/host/host';
import { initialBookCore, loadBook } from '../../src/engine/host/loadBook';
import { resetEnginesForTest } from '../../src/engine/host/registry';
import {
  combinedSaveKey,
  deleteCombinedSave,
  heroNameOf,
  listCombinedSlots,
  readCombinedSave,
  writeCombinedSave,
} from '../../src/ui/explore/combinedSaves';

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    keys: () => [...m.keys()],
  };
};

describe('fejezetes könyv: közös Mentések ablak', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  it('egy automatikus és három kézi hely, ugyanazokkal az azonosítókkal, mint a klasszikus könyvek', () => {
    const loaded = loadBook(readBookFiles('adventures/_proba-szoba'));
    const storage = memory();
    const slots = listCombinedSlots(storage, loaded.book, 'b');
    expect(slots.map((s) => s.slotId)).toEqual(['autosave', 'slot1', 'slot2', 'slot3']);
    expect(slots.every((s) => s.status === 'empty')).toBe(true);
  });

  it('a mentés hőssel, címmel, időponttal jelenik meg, betölthető és törölhető', () => {
    const loaded = loadBook(readBookFiles('adventures/_proba-szoba'));
    const storage = memory();
    const host = startBook(loaded.book, initialBookCore(loaded), 3);
    const heroName = heroNameOf(loaded.book, host);
    expect(heroName).toBeTruthy();
    writeCombinedSave(storage, 'b', 'slot3', host, { heroName, title: 'Próbaszoba' });
    const slot3 = listCombinedSlots(storage, loaded.book, 'b')[3];
    expect(slot3.status).toBe('ok');
    if (slot3.status === 'ok') {
      expect(slot3.metadata.heroName).toBe(heroName);
      expect(slot3.metadata.nodeTitle).toBe('Próbaszoba');
      expect(Number.isNaN(Date.parse(slot3.metadata.savedAt))).toBe(false);
    }
    expect(readCombinedSave(storage, 'b', 'slot3')?.game.book.chapterId).toBe(
      host.game.book.chapterId,
    );
    deleteCombinedSave(storage, 'b', 'slot3');
    expect(storage.keys()).toEqual([]);
  });

  it('a korábbi (kísérő adatok nélküli) mentések is megjelennek', () => {
    const loaded = loadBook(readBookFiles('adventures/_proba-szoba'));
    const storage = memory();
    const host = startBook(loaded.book, initialBookCore(loaded), 3);
    writeCombinedSave(storage, 'b', 'slot1', host);
    expect(storage.keys()).toEqual([combinedSaveKey('b', 'slot1')]);
    const slot1 = listCombinedSlots(storage, loaded.book, 'b')[1];
    expect(slot1.status).toBe('ok');
    if (slot1.status === 'ok') expect(slot1.metadata.heroName).toBe(heroNameOf(loaded.book, host));
  });
});
