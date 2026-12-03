import { describe, expect, test } from 'vitest';
import {
  createInitialState,
  getAvailableChoices,
  getLockedChoices,
} from '../../src/engine/story/engine';
import { describeCondition } from '../../src/ui/lockedChoices';
import { sampleHeroes, sampleItems, sampleStory } from '../fixtures/sampleContent';

const content = { heroes: sampleHeroes, items: sampleItems, story: sampleStory };

describe('zárolt választások', () => {
  test('a nem teljesülő feltételű választás zárolt, nem elérhető', () => {
    const state = { ...createInitialState(content, 'dora'), nodeId: 'n02_zarlat' };
    expect(getAvailableChoices(content, state).map(({ id }) => id)).toEqual(['c_fut']);
    expect(getLockedChoices(content, state).map(({ id }) => id)).toEqual(['c_kartya']);
    const withItem = { ...state, items: ['kartya'] };
    expect(getLockedChoices(content, withItem)).toEqual([]);
  });

  test('a leírás a tárgy nevét és a tulajdonság-küszöböt mondja ki, spoiler nélkül a jelzőknél', () => {
    const ctx = { heroes: sampleHeroes, items: sampleItems, locale: 'hu' as const };
    expect(describeCondition({ type: 'hasItem', itemId: 'kartya' }, ctx)).toBe(
      'Kell hozzá: Parancsnoki kártya',
    );
    expect(describeCondition({ type: 'statAtLeast', stat: 'technika', value: 9 }, ctx)).toContain(
      'legalább 9',
    );
    expect(describeCondition({ type: 'flag', flag: 'titok' }, ctx)).toBe(
      'Egy korábbi döntés kell hozzá',
    );
    expect(describeCondition({ type: 'hero', heroId: 'dora' }, { ...ctx, locale: 'en' })).toBe(
      'Only for Vass Dóra',
    );
  });
});
