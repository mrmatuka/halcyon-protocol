import { deserializeGameToV2, serializeGameV2 } from '../../engine/serialization';
import type { Book, HostState } from '../../engine/host/host';
import { getEngine } from '../../engine/host/registry';
import type { KeyValueStorage } from '../../persistence/playerStorage';
import {
  AUTOSAVE_SLOT_ID,
  type SaveSlotSummary,
  type SlotId,
} from '../../persistence/saveRepository';

/** Ugyanaz a felosztás, mint a klasszikus könyveknél: egy automatikus és három kézi hely. */
export const COMBINED_SLOTS = ['auto', 'slot1', 'slot2', 'slot3'] as const;
export type CombinedSlot = (typeof COMBINED_SLOTS)[number];

export const combinedSaveKey = (bookId: string, slot: CombinedSlot = 'auto') =>
  slot === 'auto' ? `kalandjatek:combined:${bookId}` : `kalandjatek:combined:${bookId}:${slot}`;

export interface CombinedSaveInfo {
  slot: CombinedSlot;
  /** Fejezet vagy helyszín címe, ha kiolvasható. */
  title?: string;
  clock?: number;
  ended: boolean;
}

/** A mentés kísérő adatai a Mentések ablakhoz (a játékállás maga külön kulcson van). */
export interface CombinedSaveMeta {
  savedAt: string;
  heroName: string;
  title: string;
}

const metaKey = (bookId: string, slot: CombinedSlot) => `${combinedSaveKey(bookId, slot)}:meta`;

export function writeCombinedSave(
  storage: KeyValueStorage,
  bookId: string,
  slot: CombinedSlot,
  host: HostState,
  meta?: { heroName: string; title: string },
): boolean {
  try {
    storage.setItem(combinedSaveKey(bookId, slot), serializeGameV2(host.game, host.rng));
    if (meta)
      storage.setItem(
        metaKey(bookId, slot),
        JSON.stringify({ savedAt: new Date().toISOString(), ...meta } satisfies CombinedSaveMeta),
      );
    return true;
  } catch {
    return false;
  }
}

export function readCombinedSave(
  storage: KeyValueStorage,
  bookId: string,
  slot: CombinedSlot,
): HostState | null {
  try {
    const raw = storage.getItem(combinedSaveKey(bookId, slot));
    if (!raw) return null;
    const { state, rng } = deserializeGameToV2(raw);
    return { game: state, rng };
  } catch {
    return null;
  }
}

/** A mentés rövid leírása a Folytatás-képernyőhöz (a fejezetmotor `describe()`-jával). */
export function describeCombinedSave(
  book: Book,
  host: HostState,
  slot: CombinedSlot,
): CombinedSaveInfo {
  const { game } = host;
  let title: string | undefined;
  try {
    const chapter = book.chapters[game.book.chapterId];
    const engine = getEngine(chapter.engine);
    const d = engine.describe?.(chapter.def, game.book.chapters[game.book.chapterId].state);
    title = d?.place ?? d?.title;
  } catch {
    title = undefined;
  }
  return {
    slot,
    title,
    clock: game.core.clock,
    ended: game.book.endingId !== null,
  };
}

function readMeta(
  storage: KeyValueStorage,
  bookId: string,
  slot: CombinedSlot,
): Partial<CombinedSaveMeta> {
  try {
    return JSON.parse(storage.getItem(metaKey(bookId, slot)) ?? '{}') as CombinedSaveMeta;
  } catch {
    return {};
  }
}

export function deleteCombinedSave(storage: KeyValueStorage, bookId: string, slot: CombinedSlot) {
  storage.removeItem(combinedSaveKey(bookId, slot));
  storage.removeItem(metaKey(bookId, slot));
}

/** A Mentések ablak (klasszikus könyvekkel közös) azonosítói ↔ a fejezetes könyv mentési helyei. */
export const toSlotId = (slot: CombinedSlot): SlotId => (slot === 'auto' ? AUTOSAVE_SLOT_ID : slot);
export const fromSlotId = (id: SlotId): CombinedSlot => (id === AUTOSAVE_SLOT_ID ? 'auto' : id);

/** A hős neve a mentett állásból (előre megadott vagy saját hős). */
export function heroNameOf(book: Book, host: HostState): string {
  const core = host.game.core as { heroId?: string; customHero?: { name?: string } };
  return core.customHero?.name ?? book.view.heroes.find((h) => h.id === core.heroId)?.name ?? '';
}

/** Az összes mentési hely összefoglalója a közös Mentések ablakhoz. */
export function listCombinedSlots(
  storage: KeyValueStorage,
  book: Book,
  bookId: string,
): SaveSlotSummary[] {
  return COMBINED_SLOTS.map((slot): SaveSlotSummary => {
    const slotId = toSlotId(slot);
    const raw = storage.getItem(combinedSaveKey(bookId, slot));
    if (!raw) return { slotId, status: 'empty' };
    const host = readCombinedSave(storage, bookId, slot);
    if (!host) return { slotId, status: 'corrupted', error: 'A mentés sérült.' };
    const meta = readMeta(storage, bookId, slot);
    const info = describeCombinedSave(book, host, slot);
    return {
      slotId,
      status: 'ok',
      metadata: {
        slotId,
        savedAt: meta.savedAt ?? '',
        heroName: meta.heroName ?? heroNameOf(book, host),
        nodeTitle: meta.title ?? info.title ?? '',
      },
    };
  });
}
