import type { Condition, Stats } from '../schema';

/** A feltételek által olvasott mezők: a mai `GameState` és a v2 `CoreState` is megfelel. */
export interface ConditionState {
  heroId?: string;
  stats?: Stats;
  items: readonly string[];
  flags: Readonly<Record<string, boolean>>;
  counters?: Readonly<Record<string, number>>;
  clues?: readonly string[];
  /** Az óra állása (abszolút percek); óra modul nélkül hiányzik. */
  clock?: number;
}

/** Kiértékel egy feltételt a játékállapoton. Tiszta függvény. */
export function evaluateCondition(condition: Condition, state: ConditionState): boolean {
  switch (condition.type) {
    case 'hero':
      return state.heroId === condition.heroId;
    case 'hasItem':
      return state.items.includes(condition.itemId);
    case 'flag': {
      const expected = condition.value ?? true;
      const actual = state.flags[condition.flag] ?? false;
      return actual === expected;
    }
    case 'statAtLeast':
      return (state.stats?.[condition.stat] ?? -Infinity) >= condition.value;
    case 'counterAtLeast':
      return (state.counters?.[condition.counter] ?? 0) >= condition.value;
    case 'counterBelow':
      return (state.counters?.[condition.counter] ?? 0) < condition.value;
    case 'hasClue':
      return state.clues?.includes(condition.clueId) ?? false;
    case 'clockBefore':
      return state.clock !== undefined && state.clock < condition.time;
    case 'all':
      return condition.conditions.every((c) => evaluateCondition(c, state));
    case 'any':
      return condition.conditions.some((c) => evaluateCondition(c, state));
    case 'not':
      return !evaluateCondition(condition.condition, state);
  }
}
