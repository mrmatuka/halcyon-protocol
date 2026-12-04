import { beforeEach, describe, expect, it } from 'vitest';
import { clockDeclarationSchema } from '../../src/engine/chapters';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import { dispatchHostAction, hostActions, startBook, type Book } from '../../src/engine/host/host';
import { resetEnginesForTest } from '../../src/engine/host/registry';
import { evaluateCondition } from '../../src/engine/core/conditions';
import { explorationSchema } from '../../src/engine/explore/schema';
import { initialStoryCore } from '../../src/engine/story/chapterEngine';
import { sampleHeroes, sampleItems, sampleStory } from '../fixtures/sampleContent';

const L = (hu: string) => ({ hu });
const rect = { type: 'rect' as const, x: 0, y: 0, w: 10, h: 10 };

const room = explorationSchema.parse({
  start: 'szoba',
  locations: [
    {
      id: 'szoba',
      title: L('Szoba'),
      image: 'images/a.jpg',
      exits: [],
      hotspots: [{ id: 'h', object: 'ora', area: rect }],
    },
  ],
  objects: [
    {
      id: 'ora',
      name: L('Óra'),
      initial: 'a',
      states: [{ id: 'a', text: L('Óra.') }],
      interactions: [
        { id: 'var', verb: 'examine', text: L('Vársz.'), cost: { minutes: 30 }, once: false },
      ],
    },
  ],
  combinations: [],
  puzzles: [],
});

const mk = (exit: unknown, effects: unknown[] = []): Book => ({
  start: 'szoba',
  chapters: {
    szoba: { engine: 'exploration', def: room },
    vege: { engine: 'story', def: sampleStory },
  },
  view: { heroes: sampleHeroes, items: sampleItems, deathEndingId: sampleStory.deathEndingId },
  clock: clockDeclarationSchema.parse({
    start: 100,
    display: 'minutes',
    deadlines: [{ id: 'lejar', at: 120, effects, ...(exit ? { exit } : {}), once: true }],
  }),
});
const core = () =>
  initialStoryCore(
    { heroes: sampleHeroes, items: sampleItems, story: sampleStory },
    sampleHeroes[0].id,
  );
const wait = (b: Book, h: ReturnType<typeof startBook>) =>
  dispatchHostAction(b, h, hostActions(b, h)[0]);

describe('határidők a gazdában', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  it('a start az óra kezdőértékét állítja', () => {
    const b = mk(null);
    expect(startBook(b, core(), 1).game.core.clock).toBe(100);
  });

  it('a határidő átlépésekor lefut a kilépés (befejezés), pontosan egyszer eseménnyel', () => {
    const b = mk({ type: 'ending', endingId: sampleStory.deathEndingId });
    const r = wait(b, startBook(b, core(), 1));
    expect(r.host.game.core.clock).toBe(130);
    expect(r.events.filter((e) => e.type === 'deadline')).toEqual([
      { type: 'deadline', id: 'lejar' },
    ]);
    expect(r.host.game.book.endingId).toBe(sampleStory.deathEndingId);
  });

  it('fejezetváltás határidőre', () => {
    const b = mk({ type: 'goToChapter', chapterId: 'vege' });
    const r = wait(b, startBook(b, core(), 1));
    expect(r.host.game.book.chapterId).toBe('vege');
  });

  it('a határidő hatásai lefutnak, és a későbbi akció már nem váltja újra', () => {
    const b = mk(null, [{ type: 'setFlag', flag: 'lejart', value: true }]);
    const first = wait(b, startBook(b, core(), 1));
    expect(first.host.game.core.flags.lejart).toBe(true);
    const second = wait(b, first.host);
    expect(second.events.some((e) => e.type === 'deadline')).toBe(false);
  });

  it('clockBefore: az óra állásától függ', () => {
    const c = { items: [], flags: {}, clock: 100 };
    expect(evaluateCondition({ type: 'clockBefore', time: 120 }, c)).toBe(true);
    expect(evaluateCondition({ type: 'clockBefore', time: 100 }, c)).toBe(false);
    expect(evaluateCondition({ type: 'clockBefore', time: 999 }, { items: [], flags: {} })).toBe(
      false,
    );
  });
});
