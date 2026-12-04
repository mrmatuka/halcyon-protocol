import type { CheckResult } from '../engine/core/checks';
import {
  applyChoice,
  canUseCardOnChoice,
  createInitialState,
  useHealCard as applyHealCard,
} from '../engine/story/engine';
import { createRng, type RngState } from '../engine/core/rng';
import type { GameState } from '../engine/schema';
import type { Content } from '../engine/story/validate';

export type Screen = 'menu' | 'heroSelect' | 'playing';

export interface UiState {
  screen: Screen;
  seedInput: string;
  gameState: GameState | null;
  rng: RngState;
  lastCheck: CheckResult | null;
  error: string | null;
}

export type UiAction =
  | { type: 'GO_MENU' }
  | { type: 'GO_HERO_SELECT' }
  | { type: 'SET_SEED_INPUT'; seed: string }
  | {
      type: 'START_GAME';
      content: Content;
      fallbackSeed: number;
      heroId: string;
      customHero?: Content['heroes'][number];
      difficultyModifier?: number;
    }
  | { type: 'CHOOSE'; content: Content; choiceId: string; useCard?: boolean }
  | { type: 'USE_HEAL_CARD'; content: Content }
  | { type: 'REROLL_WITH_CARD'; content: Content; index: number }
  | { type: 'LOAD_GAME'; gameState: GameState; rng: RngState }
  | { type: 'CLEAR_ERROR' };

export function createInitialUiState(): UiState {
  return {
    screen: 'menu',
    seedInput: '',
    gameState: null,
    rng: createRng(1),
    lastCheck: null,
    error: null,
  };
}

export function gameReducer(state: UiState, action: UiAction): UiState {
  switch (action.type) {
    case 'GO_MENU':
      return { ...state, screen: 'menu', error: null };
    case 'GO_HERO_SELECT':
      return { ...state, screen: 'heroSelect', error: null };
    case 'SET_SEED_INPUT':
      return { ...state, seedInput: action.seed };
    case 'START_GAME': {
      const { content, customHero, heroId } = action;
      const gameState = createInitialState(
        customHero ? { ...content, heroes: [customHero] } : content,
        heroId,
      );
      if (customHero) gameState.customHero = customHero;
      gameState.runId = String(action.fallbackSeed);
      if (action.difficultyModifier) gameState.difficultyModifier = action.difficultyModifier;
      const seedValue =
        state.seedInput.trim() !== '' ? state.seedInput.trim() : action.fallbackSeed;
      return {
        ...state,
        screen: 'playing',
        gameState,
        rng: createRng(seedValue),
        lastCheck: null,
        error: null,
      };
    }
    case 'CHOOSE': {
      if (!state.gameState) return state;
      try {
        const first = recordChoice(
          action.content,
          state.gameState,
          action.choiceId,
          state.rng,
          action.useCard,
        );
        const next = action.content.story.nodes.find(({ id }) => id === first.state.nodeId);
        const transition =
          next?.kind === 'scene' && next.compact && next.choices.length === 1
            ? next.choices[0]
            : undefined;
        const result =
          transition &&
          'target' in transition &&
          !transition.condition &&
          !transition.effects?.length &&
          transition.target !== next?.id
            ? recordChoice(action.content, first.state, transition.id, first.rng)
            : first;
        return {
          ...state,
          gameState: result.state,
          rng: result.rng,
          lastCheck: first.checkResult,
          error: null,
        };
      } catch (err) {
        return { ...state, error: err instanceof Error ? err.message : 'Hiba történt.' };
      }
    }
    case 'USE_HEAL_CARD': {
      if (!state.gameState) return state;
      try {
        const nextGameState = applyHealCard(action.content, state.gameState);
        return { ...state, gameState: nextGameState, error: null };
      } catch (err) {
        return { ...state, error: err instanceof Error ? err.message : 'Hiba történt.' };
      }
    }
    case 'REROLL_WITH_CARD': {
      const current = state.gameState;
      const step = current?.timeline?.[action.index];
      if (!current || !step || step.outcome !== 'failure') return state;
      const route = current.route ?? { nodeIds: [step.before.nodeId], partial: true };
      const base: GameState = {
        ...step.before,
        customHero: current.customHero,
        runId: current.runId,
        route: { ...route, nodeIds: route.nodeIds.slice(0, step.routeLength) },
        timeline: current.timeline?.slice(0, action.index),
      };
      if (!canUseCardOnChoice(action.content, base, step.choiceId)) return state;
      const loaded = gameReducer(state, { type: 'LOAD_GAME', gameState: base, rng: step.rng });
      return gameReducer(loaded, {
        type: 'CHOOSE',
        content: action.content,
        choiceId: step.choiceId,
        useCard: true,
      });
    }
    case 'LOAD_GAME':
      return {
        ...state,
        screen: 'playing',
        gameState: action.gameState,
        rng: action.rng,
        lastCheck: null,
        error: null,
      };
    case 'CLEAR_ERROR':
      return { ...state, error: null };
  }
}

function recordChoice(
  content: Content,
  state: GameState,
  choiceId: string,
  rng: RngState,
  useCard?: boolean,
) {
  const { route, timeline = [], customHero, runId, ...before } = state;
  const result = applyChoice(content, { ...before, customHero, route }, choiceId, rng, { useCard });
  const outcome = result.checkResult
    ? result.checkResult.success
      ? 'success'
      : 'failure'
    : 'chosen';
  const step: NonNullable<GameState['timeline']>[number] = {
    before,
    rng,
    routeLength: route?.nodeIds.length ?? 1,
    choiceId,
    target: result.state.nodeId,
    outcome,
  };
  return {
    ...result,
    state: { ...result.state, runId, timeline: [...timeline, step].slice(-250) },
  };
}
