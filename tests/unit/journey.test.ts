import { describe, expect, test } from 'vitest';
import { createInitialState } from '../../src/engine/story/engine';
import { createRng } from '../../src/engine/core/rng';
import { deserializeGame, serializeGame } from '../../src/engine/serialization';
import { forkRun } from '../../src/platform/discoveries';
import { createInitialUiState, gameReducer } from '../../src/ui/gameReducer';
import { buildTravelledGraph } from '../../src/ui/components/travelledGraph';
import { sampleHeroes, sampleItems, sampleStory } from '../fixtures/sampleContent';

describe('a mentett kalandútvonal', () => {
  test('elágazáskor az eredeti véletlenállapotot és az akkori tárgyakat állítja vissza', () => {
    const content = { heroes: sampleHeroes, items: sampleItems, story: sampleStory };
    const state = createInitialState(content, sampleHeroes[0].id);
    const start = content.story.nodes.find((node) => node.id === state.nodeId)!;
    if (start.kind !== 'scene') throw new Error('Expected a scene');
    const rng = createRng('fork');
    const played = gameReducer(
      { ...createInitialUiState(), gameState: state, rng },
      {
        type: 'CHOOSE',
        content,
        choiceId: start.choices[0].id,
      },
    );
    expect(played.gameState?.nodeId).not.toBe(state.nodeId);
    const restored = deserializeGame(serializeGame(played.gameState!, played.rng));
    const fork = forkRun(restored.state, 0, 'new-run');
    expect(fork?.state.nodeId).toBe(state.nodeId);
    expect(fork?.state.items).toEqual(state.items);
    expect(fork?.state.timeline).toEqual([]);
    expect(fork?.rng).toBe(rng);
  });

  test('külön futások között nem jelenik meg mesterséges térképél', () => {
    const graph = buildTravelledGraph(['c', 'd'], new Set(['a', 'b', 'c', 'd']), [['a', 'b']]);
    expect(graph.edges).toEqual([
      { from: 'a', to: 'b' },
      { from: 'c', to: 'd' },
    ]);
  });
});
