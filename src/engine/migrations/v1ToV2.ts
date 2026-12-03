import { LEGACY_CHAPTER_ID } from '../chapters';
import type { GameState } from '../schema';
import type { RngState } from '../core/rng';
import type {
  ChapterEnvelope,
  CoreState,
  GameStateV2,
  Snapshot,
  TimelineStep,
} from '../state/gameStateV2';

type V1Checkpoint = Omit<GameState, 'route' | 'runId' | 'timeline' | 'customHero'> & {
  customHero?: GameState['customHero'];
};

const storyEnvelope = (nodeId: string): ChapterEnvelope => ({
  engine: 'story',
  v: 1,
  state: { nodeId },
});

function coreOf(s: V1Checkpoint, withCustomHero: boolean): CoreState {
  return {
    heroId: s.heroId,
    ...(withCustomHero && s.customHero ? { customHero: s.customHero } : {}),
    ...(s.difficultyModifier !== undefined ? { difficultyModifier: s.difficultyModifier } : {}),
    stats: s.stats,
    maxHp: s.maxHp,
    cardUsed: s.cardUsed,
    items: s.items,
    flags: s.flags,
    counters: s.counters ?? {},
    clues: s.clues ?? [],
  };
}

function snapshotOf(before: V1Checkpoint): Snapshot {
  // A `before.endingId` kimarad: a visszalépés mindig null-ra állítja.
  return {
    core: coreOf(before, false) as Snapshot['core'],
    chapterId: LEGACY_CHAPTER_ID,
    chapters: { [LEGACY_CHAPTER_ID]: storyEnvelope(before.nodeId) },
    visited: [],
  };
}

/**
 * Tiszta migráció (docs/save-format-v2.md 5. pont): nincs RNG- vagy időfüggés, az `rng` változatlan.
 * A bemenetet nem módosítja.
 */
export function migrateV1ToV2(
  state: GameState,
  rng: RngState,
): { state: GameStateV2; rng: RngState } {
  const timeline: TimelineStep[] | undefined = state.timeline?.map((step) => ({
    before: snapshotOf(step.before),
    rng: step.rng,
    routeLength: step.routeLength,
    choiceId: step.choiceId,
    target: step.target,
    outcome: step.outcome,
  }));
  return {
    rng,
    state: {
      core: coreOf(state, true),
      book: {
        chapterId: LEGACY_CHAPTER_ID,
        chapters: { [LEGACY_CHAPTER_ID]: storyEnvelope(state.nodeId) },
        visited: [],
        endingId: state.endingId,
        ...(state.route
          ? {
              route: {
                segments: [{ chapterId: LEGACY_CHAPTER_ID, ids: [...state.route.nodeIds] }],
                partial: state.route.partial,
              },
            }
          : {}),
      },
      ...(state.runId !== undefined ? { runId: state.runId } : {}),
      ...(timeline ? { timeline } : {}),
    },
  };
}
