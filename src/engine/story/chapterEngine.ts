import { z } from 'zod';
import type { CheckResult } from '../core/checks';
import type { RngState } from '../core/rng';
import { idSchema, storySchema, type GameState, type Story } from '../schema';
import { parseChapterTarget } from '../host/host';
import type { BookView, ChapterEngine, ContentError, EngineEvent, StepResult } from '../host/types';
import { coreToLegacy, legacyToCore } from '../core/legacyBridge';
import type { CoreState } from '../state/gameStateV2';
import {
  applyChoiceDetailed,
  createInitialState,
  getAvailableChoices,
  useHealCard as applyHealCard,
} from './engine';
import { validateContent } from './validate';

export const STORY_ENGINE_VERSION = 1;

export interface StoryChapterState {
  nodeId: string;
}
export type StoryAction =
  { type: 'choose'; choiceId: string; useCard?: boolean } | { type: 'useHealCard' };

const storyStateSchema = z.strictObject({ nodeId: idSchema });

const toLegacy = (core: CoreState, state: StoryChapterState): GameState =>
  coreToLegacy(core, state.nodeId);
const fromLegacy = legacyToCore;

const contentOf = (story: Story, view: BookView) => ({
  heroes: [...view.heroes],
  items: [...view.items],
  story,
});

function itemEvents(before: readonly string[], after: readonly string[]): EngineEvent[] {
  return [
    ...after
      .filter((i) => !before.includes(i))
      .map((itemId) => ({ type: 'itemGained' as const, itemId })),
    ...before
      .filter((i) => !after.includes(i))
      .map((itemId) => ({ type: 'itemLost' as const, itemId })),
  ];
}

export const storyEngine: ChapterEngine<Story, StoryChapterState, StoryAction> = {
  id: 'story',
  version: STORY_ENGINE_VERSION,

  parseDefinition: (raw) => storySchema.parse(raw),
  parseState: (raw, savedVersion) => {
    if (savedVersion !== STORY_ENGINE_VERSION) {
      throw new Error(`Nem támogatott story állapotverzió: ${savedVersion}.`);
    }
    return storyStateSchema.parse(raw);
  },
  validate: (def, book): ContentError[] =>
    validateContent(
      { heroes: [...book.heroes], items: [...book.items], story: def },
      undefined,
      book.chapterIds,
    ),

  enter: (def, ctx, saved) => {
    if (saved) return { state: saved, core: ctx.core };
    const nodeId = ctx.entry ?? def.startNodeId;
    if (!def.nodes.some((n) => n.id === nodeId))
      throw new Error(`Ismeretlen csomópont: „${nodeId}".`);
    return { state: { nodeId }, core: ctx.core };
  },

  endingOf: (def, state) => {
    const node = def.nodes.find((n) => n.id === state.nodeId);
    return node?.kind === 'ending' ? node.id : null;
  },

  getActions: (def, core, state, view) => {
    const legacy = toLegacy(core, state);
    return getAvailableChoices(contentOf(def, view), legacy).map((c) => ({
      type: 'choose' as const,
      choiceId: c.id,
    }));
  },

  applyAction: (def, core, state, action, rng: RngState, view): StepResult<StoryChapterState> => {
    const content = contentOf(def, view);
    const legacy = toLegacy(core, state);
    let next: GameState;
    let nextRng = rng;
    let check: CheckResult | null = null;
    let chapterTarget: string | undefined;
    if (action.type === 'useHealCard') {
      next = applyHealCard(content, legacy);
    } else {
      const res = applyChoiceDetailed(content, legacy, action.choiceId, rng, {
        useCard: action.useCard,
      });
      chapterTarget = res.chapterTarget;
      next = res.state;
      nextRng = res.rng;
      check = res.checkResult;
    }
    const events: EngineEvent[] = [
      ...(check ? [{ type: 'check' as const, result: check }] : []),
      ...itemEvents(core.items, next.items),
    ];
    return {
      core: fromLegacy(core, next),
      state: { nodeId: next.nodeId },
      rng: nextRng,
      events,
      ...(chapterTarget !== undefined
        ? { exit: { kind: 'goToChapter' as const, ...parseChapterTarget(chapterTarget)! } }
        : next.endingId !== null
          ? { exit: { kind: 'ending' as const, endingId: next.endingId } }
          : {}),
    };
  },

  routeId: (state) => state.nodeId,

  describe: (def, state) => {
    const node = def.nodes.find((n) => n.id === state.nodeId);
    return { title: node?.title ?? state.nodeId };
  },
};

/** A mai kezdőállapotból a story-fejezet kezdő magja (átmeneti segéd a gazdának és a tesztnek). */
export function initialStoryCore(
  content: { heroes: BookView['heroes']; items: BookView['items']; story: Story },
  heroId: string,
): CoreState {
  const legacy = createInitialState(
    { heroes: [...content.heroes], items: [...content.items], story: content.story },
    heroId,
  );
  return {
    ...fromLegacy({ items: [], flags: {}, counters: {}, clues: [] }, legacy),
    heroId: legacy.heroId,
  };
}
