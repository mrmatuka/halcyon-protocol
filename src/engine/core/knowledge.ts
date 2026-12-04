import type { CoreState } from '../state/gameStateV2';

export interface KnowledgeDeclarations {
  /** `knowledge` hatókörű flagek. */
  flags: readonly string[];
  /** `knowledge` hatókörű számlálók. */
  counters: readonly string[];
  /** A nyomok (clues) túlélik-e az újraindítást (Időhurok: alapból igen). */
  keepClues: boolean;
}

/**
 * Hurok-újraindítás: a mag visszaáll a kezdőállapotra, kivéve a `knowledge` hatókörű elemeket (és a nyomokat,
 * ha `keepClues`). A karakter (hős, kártya, életerő) is a kezdőállapotra áll. Tiszta függvény.
 */
export function resetKeepingKnowledge(
  current: CoreState,
  initial: CoreState,
  keep: KnowledgeDeclarations,
): CoreState {
  const flags = { ...initial.flags };
  for (const id of keep.flags) {
    if (id in current.flags) flags[id] = current.flags[id];
  }
  const counters = { ...initial.counters };
  for (const id of keep.counters) {
    if (id in current.counters) counters[id] = current.counters[id];
  }
  const clues = keep.keepClues
    ? [...initial.clues, ...current.clues.filter((c) => !initial.clues.includes(c))]
    : [...initial.clues];
  return {
    ...initial,
    ...(current.customHero ? { customHero: current.customHero } : {}),
    flags,
    counters,
    clues,
  };
}
