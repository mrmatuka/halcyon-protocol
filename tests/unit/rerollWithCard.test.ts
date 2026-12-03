import { describe, expect, test } from 'vitest';
import { createInitialState } from '../../src/engine/story/engine';
import { createRng } from '../../src/engine/core/rng';
import { createInitialUiState, gameReducer } from '../../src/ui/gameReducer';
import { sampleHeroes, sampleItems, sampleStory } from '../fixtures/sampleContent';

const hero = {
  ...sampleHeroes[0],
  id: 'gyors',
  stats: { ...sampleHeroes[0].stats, reflex: 3 },
  card: {
    id: 'gyors-reakcio',
    name: 'Gyors reakció',
    description: 'Egy Reflex-próba újradobható.',
    options: [{ type: 'reroll' as const, stats: ['reflex' as const] }],
  },
};
const content = { heroes: [hero], items: sampleItems, story: sampleStory };

function failedCheck() {
  for (let seed = 1; seed < 200; seed++) {
    const base = { ...createInitialState(content, hero.id), nodeId: 'n02_zarlat' };
    const played = gameReducer(
      { ...createInitialUiState(), gameState: base, rng: createRng(`seed-${seed}`) },
      { type: 'CHOOSE', content, choiceId: 'c_fut' },
    );
    if (played.lastCheck && !played.lastCheck.success) return played;
  }
  throw new Error('No failed check found');
}

describe('REROLL_WITH_CARD', () => {
  test('a megbukott próbát ugyanabból az állapotból, a kártyával dobja újra', () => {
    const failed = failedCheck();
    const index = failed.gameState!.timeline!.length - 1;
    const again = gameReducer(failed, { type: 'REROLL_WITH_CARD', content, index });
    expect(again.lastCheck?.rerolledFrom).not.toBeNull();
    expect(again.lastCheck?.rerolledFrom?.dice).toEqual(failed.lastCheck?.dice);
    expect(again.gameState?.timeline).toHaveLength(index + 1);
    expect(again.gameState?.cardUsed).toBe(true);
  });

  test('sikeres vagy nem létező lépésnél nem csinál semmit', () => {
    const failed = failedCheck();
    expect(gameReducer(failed, { type: 'REROLL_WITH_CARD', content, index: 99 })).toBe(failed);
  });
});
