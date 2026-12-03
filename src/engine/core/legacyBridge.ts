import type { GameState } from '../schema';
import type { CoreState } from '../state/gameStateV2';

/** Az átmeneti híd: a történet-motor a mai, lapos `GameState`-en dolgozik. */
export function coreToLegacy(core: CoreState, nodeId: string): GameState {
  if (
    core.heroId === undefined ||
    core.stats === undefined ||
    core.maxHp === undefined ||
    core.cardUsed === undefined
  ) {
    throw new Error('A művelethez karakter modul kell (heroId, stats, maxHp, cardUsed).');
  }
  return {
    heroId: core.heroId,
    ...(core.customHero ? { customHero: core.customHero } : {}),
    ...(core.difficultyModifier !== undefined
      ? { difficultyModifier: core.difficultyModifier }
      : {}),
    nodeId,
    stats: core.stats,
    maxHp: core.maxHp,
    items: core.items,
    flags: core.flags,
    ...(Object.keys(core.counters).length ? { counters: core.counters } : {}),
    ...(core.clues.length ? { clues: core.clues } : {}),
    cardUsed: core.cardUsed,
    endingId: null,
  };
}

export function legacyToCore(core: CoreState, legacy: GameState): CoreState {
  return {
    ...core,
    stats: legacy.stats,
    maxHp: legacy.maxHp,
    items: legacy.items,
    flags: legacy.flags,
    counters: legacy.counters ?? core.counters,
    clues: legacy.clues ?? core.clues,
    cardUsed: legacy.cardUsed,
  };
}
