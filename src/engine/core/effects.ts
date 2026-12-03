import type { Effect, Stats } from '../schema';
import type { CounterBounds } from './declarations';

function clampCounter(value: number, bounds: CounterBounds | undefined): number {
  return Math.min(bounds?.max ?? Infinity, Math.max(bounds?.min ?? 0, value));
}

/** A hatások által olvasott és írt mezők: a mai `GameState` és a v2 `CoreState` is megfelel. */
export interface EffectState {
  stats?: Stats;
  maxHp?: number;
  items: string[];
  flags: Record<string, boolean>;
  counters?: Record<string, number>;
  clues?: string[];
}

/** Egy hatást alkalmaz az állapotra. Tiszta függvény: a bemenet nem változik. */
export function applyEffect<S extends EffectState>(
  state: S,
  effect: Effect,
  counters?: Readonly<Record<string, CounterBounds>>,
): S {
  switch (effect.type) {
    case 'changeStat': {
      if (!state.stats) throw new Error('A(z) changeStat hatáshoz karakter modul kell.');
      const next = state.stats[effect.stat] + effect.delta;
      const upper = effect.stat === 'eletero' ? (state.maxHp ?? Infinity) : Infinity;
      const value = Math.min(upper, Math.max(0, next));
      return { ...state, stats: { ...state.stats, [effect.stat]: value } };
    }
    case 'addItem':
      return state.items.includes(effect.itemId)
        ? { ...state, items: [...state.items] }
        : { ...state, items: [...state.items, effect.itemId] };
    case 'removeItem':
      return { ...state, items: state.items.filter((id) => id !== effect.itemId) };
    case 'setFlag':
      return { ...state, flags: { ...state.flags, [effect.flag]: effect.value ?? true } };
    case 'changeCounter': {
      const current = state.counters?.[effect.counter] ?? 0;
      const value = clampCounter(current + effect.delta, counters?.[effect.counter]);
      return { ...state, counters: { ...state.counters, [effect.counter]: value } };
    }
    case 'setCounter': {
      const value = clampCounter(effect.value, counters?.[effect.counter]);
      return { ...state, counters: { ...state.counters, [effect.counter]: value } };
    }
    case 'addClue':
      return (state.clues ?? []).includes(effect.clueId)
        ? state
        : { ...state, clues: [...(state.clues ?? []), effect.clueId] };
  }
}

/** Sorrendben alkalmaz több hatást. */
export function applyEffects<S extends EffectState>(
  state: S,
  effects: readonly Effect[],
  counters?: Readonly<Record<string, CounterBounds>>,
): S {
  return effects.reduce((acc, effect) => applyEffect(acc, effect, counters), state);
}
