import { deserializeGameToV2, serializeGameV2 } from '../../engine/serialization';
import type { Book, HostState } from '../../engine/host/host';
import { getEngine } from '../../engine/host/registry';
import type { KeyValueStorage } from '../../persistence/playerStorage';

export const COMBINED_SLOTS = ['auto', 'slot1', 'slot2'] as const;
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

export function writeCombinedSave(
  storage: KeyValueStorage,
  bookId: string,
  slot: CombinedSlot,
  host: HostState,
): boolean {
  try {
    storage.setItem(combinedSaveKey(bookId, slot), serializeGameV2(host.game, host.rng));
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
