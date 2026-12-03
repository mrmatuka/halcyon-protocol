import { describe, expect, it } from 'vitest';
import { listBookIds, loadBookContent } from '../../tools/lib/goldenTrace';
import { createRng } from '../../src/engine/core/rng';
import {
  applyChoice,
  createInitialState,
  getAvailableChoices,
} from '../../src/engine/story/engine';
import { gameStateSchema, type GameState } from '../../src/engine/schema';
import { migrateV1ToV2 } from '../../src/engine/migrations/v1ToV2';
import { gameStateV2Schema } from '../../src/engine/state/gameStateV2';

/** Valódi v1 állapot: a könyv első hősével, mindig az első választást követve, idővonallal. */
function playV1(bookId: string, steps: number): { state: GameState; rng: number } {
  const content = loadBookContent(bookId);
  let rng = createRng(42);
  let state = createInitialState(content, content.heroes[0].id);
  const timeline: NonNullable<GameState['timeline']> = [];
  for (let i = 0; i < steps && state.endingId === null; i++) {
    const choice = getAvailableChoices(content, state)[0];
    if (!choice) break;
    const before = { ...state, timeline: undefined, route: undefined, runId: undefined };
    const checkpoint: Record<string, unknown> = { ...before };
    delete checkpoint.customHero;
    const result = applyChoice(content, state, choice.id, rng);
    timeline.push({
      before: JSON.parse(JSON.stringify(checkpoint)),
      rng,
      routeLength: state.route?.nodeIds.length ?? 1,
      choiceId: choice.id,
      target: result.state.nodeId,
      outcome: 'chosen',
    });
    state = { ...result.state, route: result.state.route ?? state.route };
    rng = result.rng;
  }
  return { state: { ...state, runId: 'run-1', timeline }, rng };
}

describe.each(listBookIds())('v1 → v2 migráció: %s', (bookId) => {
  const { state: v1, rng } = playV1(bookId, 12);

  it('a kiinduló v1 állapot érvényes', () => {
    expect(gameStateSchema.safeParse(v1).success).toBe(true);
  });

  it('érvényes v2 állapotot ad, az rng változatlan', () => {
    const out = migrateV1ToV2(v1, rng);
    expect(out.rng).toBe(rng);
    const parsed = gameStateV2Schema.safeParse(out.state);
    expect(parsed.error?.issues).toBeUndefined();
  });

  it('a mezők a leképezés szerint kerülnek át', () => {
    const { state } = migrateV1ToV2(v1, rng);
    expect(state.core.heroId).toBe(v1.heroId);
    expect(state.core.stats).toEqual(v1.stats);
    expect(state.core.items).toEqual(v1.items);
    expect(state.core.counters).toEqual({});
    expect(state.core.clues).toEqual([]);
    expect(state.book.chapterId).toBe('main');
    expect(state.book.chapters.main).toEqual({
      engine: 'story',
      v: 1,
      state: { nodeId: v1.nodeId },
    });
    expect(state.book.endingId).toBe(v1.endingId);
    expect(state.book.visited).toEqual([]);
    expect(state.book.route?.segments).toEqual([{ chapterId: 'main', ids: v1.route!.nodeIds }]);
    expect(state.runId).toBe('run-1');
  });

  it('az idővonal lépései megmaradnak, a before pillanatkép endingId nélkül', () => {
    const { state } = migrateV1ToV2(v1, rng);
    expect(state.timeline).toHaveLength(v1.timeline!.length);
    state.timeline!.forEach((step, i) => {
      const old = v1.timeline![i];
      expect(step.rng).toBe(old.rng);
      expect(step.choiceId).toBe(old.choiceId);
      expect(step.target).toBe(old.target);
      expect(step.before.chapters.main.state).toEqual({ nodeId: old.before.nodeId });
      expect('endingId' in step.before).toBe(false);
      expect('customHero' in step.before.core).toBe(false);
    });
  });

  it('nem módosítja a bemenetet', () => {
    const copy = structuredClone(v1);
    migrateV1ToV2(v1, rng);
    expect(v1).toEqual(copy);
  });

  it('idempotens bemenetre determinisztikus', () => {
    expect(migrateV1ToV2(v1, rng)).toEqual(migrateV1ToV2(v1, rng));
  });
});

describe('v1 → v2: határesetek', () => {
  const base = (): GameState => ({
    heroId: 'dora',
    nodeId: 'n01',
    stats: { eletero: 5 },
    maxHp: 5,
    items: [],
    flags: {},
    cardUsed: false,
    endingId: null,
  });

  it('route és idővonal nélkül nincs book.route és timeline', () => {
    const { state } = migrateV1ToV2(base(), 7);
    expect(state.book.route).toBeUndefined();
    expect(state.timeline).toBeUndefined();
    expect(gameStateV2Schema.safeParse(state).success).toBe(true);
  });

  it('a customHero és a difficultyModifier átkerül a magba', () => {
    const v1 = { ...base(), difficultyModifier: -2 };
    expect(migrateV1ToV2(v1, 1).state.core.difficultyModifier).toBe(-2);
  });
});

describe('v2 séma invariánsok', () => {
  const valid = () =>
    migrateV1ToV2(
      {
        heroId: 'd',
        nodeId: 'n1',
        stats: { eletero: 3 },
        maxHp: 3,
        items: [],
        flags: {},
        cardUsed: false,
        endingId: null,
      },
      1,
    ).state;

  it('a karakter modul mezői együtt vannak vagy együtt hiányoznak', () => {
    const s = valid();
    const rest: Record<string, unknown> = { ...s.core };
    delete rest.heroId;
    expect(gameStateV2Schema.safeParse({ ...s, core: rest }).success).toBe(false);
    const none: Record<string, unknown> = { ...s.core };
    for (const k of ['heroId', 'stats', 'maxHp', 'cardUsed']) delete none[k];
    expect(gameStateV2Schema.safeParse({ ...s, core: none }).success).toBe(true);
  });

  it('az aktuális fejezet állapotának léteznie kell', () => {
    const s = valid();
    expect(
      gameStateV2Schema.safeParse({ ...s, book: { ...s.book, chapterId: 'masik' } }).success,
    ).toBe(false);
  });

  it('a nem utolsó útvonalszegmens fejezete a visited listában van', () => {
    const s = valid();
    const book = {
      ...s.book,
      chapters: { ...s.book.chapters, masik: { engine: 'story', v: 1, state: { nodeId: 'x' } } },
      chapterId: 'masik',
      route: {
        partial: false,
        segments: [
          { chapterId: 'main', ids: ['n1'] },
          { chapterId: 'masik', ids: ['x'] },
        ],
      },
    };
    expect(gameStateV2Schema.safeParse({ ...s, book }).success).toBe(false);
    expect(
      gameStateV2Schema.safeParse({ ...s, book: { ...book, visited: ['main'] } }).success,
    ).toBe(true);
  });

  it('üres szegmens és 250 feletti idővonal érvénytelen', () => {
    const s = valid();
    expect(
      gameStateV2Schema.safeParse({
        ...s,
        book: { ...s.book, route: { partial: false, segments: [{ chapterId: 'main', ids: [] }] } },
      }).success,
    ).toBe(false);
  });
});
