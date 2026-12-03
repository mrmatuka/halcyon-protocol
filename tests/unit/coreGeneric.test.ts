import { describe, expect, it } from 'vitest';
import { evaluateCondition } from '../../src/engine/core/conditions';
import { applyEffects } from '../../src/engine/core/effects';

/** Karakter nélküli mag (characterMode: none): a közös feltételek és hatások itt is futnak. */
const core = {
  items: [] as string[],
  flags: {} as Record<string, boolean>,
  counters: {},
  clues: [] as string[],
};

describe('a közös mag karakter nélkül', () => {
  it('tárgy, flag, számláló és nyom hatás/feltétel működik', () => {
    const next = applyEffects(core, [
      { type: 'addItem', itemId: 'kulcs' },
      { type: 'setFlag', flag: 'lampa' },
      { type: 'changeCounter', counter: 'gyanu', delta: 2 },
      { type: 'addClue', clueId: 'level' },
    ]);
    expect(evaluateCondition({ type: 'hasItem', itemId: 'kulcs' }, next)).toBe(true);
    expect(evaluateCondition({ type: 'flag', flag: 'lampa' }, next)).toBe(true);
    expect(evaluateCondition({ type: 'counterAtLeast', counter: 'gyanu', value: 2 }, next)).toBe(
      true,
    );
    expect(evaluateCondition({ type: 'hasClue', clueId: 'level' }, next)).toBe(true);
    expect(core.items).toEqual([]);
  });

  it('a hős- és tulajdonság-feltétel hamis, a changeStat érthető hibát dob', () => {
    expect(evaluateCondition({ type: 'hero', heroId: 'dora' }, core)).toBe(false);
    expect(evaluateCondition({ type: 'statAtLeast', stat: 'reflex', value: 0 }, core)).toBe(false);
    expect(() => applyEffects(core, [{ type: 'changeStat', stat: 'eletero', delta: -1 }])).toThrow(
      /karakter modul/,
    );
  });
});
