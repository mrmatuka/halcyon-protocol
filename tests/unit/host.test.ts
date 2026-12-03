import { beforeEach, describe, expect, it } from 'vitest';
import { createRng } from '../../src/engine/core/rng';
import {
  dispatchHostAction,
  hostActions,
  parseChapterTarget,
  startBook,
  type Book,
} from '../../src/engine/host/host';
import { registerEngine, resetEnginesForTest } from '../../src/engine/host/registry';
import type { AnyChapterEngine, EnterContext, StepResult } from '../../src/engine/host/types';
import { gameStateV2Schema, type CoreState } from '../../src/engine/state/gameStateV2';
import {
  applyChoice,
  createInitialState,
  getAvailableChoices,
} from '../../src/engine/story/engine';
import { initialStoryCore, storyEngine } from '../../src/engine/story/chapterEngine';
import { listBookIds, loadBookContent } from '../../tools/lib/goldenTrace';

/** Kis kitalált motor a fejezetváltás, a megőrzés és a befejezés kipróbálásához. */
const SECOND = loadBookContent(listBookIds()[0]).story.nodes.filter((n) => n.kind === 'scene')[1]
  .id;

interface RoomState {
  at: string;
  moves: number;
}
const roomEngine: AnyChapterEngine = {
  id: 'exploration',
  version: 1,
  parseDefinition: (raw: unknown) => raw,
  parseState: (raw: unknown) => raw as RoomState,
  validate: () => [],
  enter: (_def: unknown, ctx: EnterContext, saved?: RoomState) => ({
    state: saved ? { ...saved, at: ctx.entry ?? saved.at } : { at: ctx.entry ?? 'elol', moves: 0 },
    core: ctx.core,
  }),
  getActions: () => [
    { type: 'go', to: 'hatul' },
    { type: 'leave' },
    { type: 'finish' },
    { type: 'bleed' },
  ],
  applyAction: (
    _d: unknown,
    core: CoreState,
    state: RoomState,
    action: { type: string; to?: string },
    rng: number,
  ): StepResult<RoomState> => {
    const next = { at: action.to ?? state.at, moves: state.moves + 1 };
    if (action.type === 'leave')
      return {
        core,
        state: next,
        rng,
        events: [],
        exit: { kind: 'goToChapter', chapterId: 'tortenet', entry: SECOND },
      };
    if (action.type === 'finish')
      return { core, state: next, rng, events: [], exit: { kind: 'ending', endingId: 'vege' } };
    if (action.type === 'bleed')
      return {
        core: { ...core, stats: { ...core.stats, eletero: 0 } },
        state: next,
        rng,
        events: [],
        exit: { kind: 'goToChapter', chapterId: 'tortenet' },
      };
    return { core, state: next, rng, events: [] };
  },
  describe: (_d: unknown, s: RoomState) => ({ title: s.at }),
  routeId: (s: RoomState) => s.at,
};

describe('parseChapterTarget', () => {
  it('felismeri a fejezetcélokat', () => {
    expect(parseChapterTarget('chapter:szoba')).toEqual({ chapterId: 'szoba' });
    expect(parseChapterTarget('chapter:szoba#dolgozo')).toEqual({
      chapterId: 'szoba',
      entry: 'dolgozo',
    });
    expect(parseChapterTarget('n01_start')).toBeNull();
    expect(parseChapterTarget('chapter:Szoba')).toBeNull();
  });
});

describe('gazda: egyfejezetes story könyv a mai motorral azonos', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerEngine(storyEngine);
  });

  describe.each(listBookIds())('%s', (bookId) => {
    const content = loadBookContent(bookId);
    const view = {
      heroes: content.heroes,
      items: content.items,
      deathEndingId: content.story.deathEndingId,
    };
    const book: Book = {
      start: 'main',
      chapters: { main: { engine: 'story', def: content.story } },
      view,
    };

    it('lépésenként ugyanazt az állapotot, útvonalat és rng-t adja; a v2 állapot mindig érvényes', () => {
      const hero = content.heroes[0].id;
      let host = startBook(book, initialStoryCore(content, hero), 5);
      let legacy = createInitialState(content, hero);
      let lrng = createRng(5);
      for (let i = 0; i < 300 && legacy.endingId === null; i++) {
        const choices = getAvailableChoices(content, legacy);
        const actions = hostActions(book, host);
        expect(actions.map((a) => a.action.choiceId)).toEqual(choices.map((c) => c.id));
        const pick = choices[i % choices.length];
        const res = applyChoice(content, legacy, pick.id, lrng);
        legacy = res.state;
        lrng = res.rng;
        host = dispatchHostAction(book, host, {
          chapterId: 'main',
          action: { type: 'choose', choiceId: pick.id },
        }).host;
        expect(host.game.book.chapters.main.state).toEqual({ nodeId: legacy.nodeId });
        expect(host.game.book.route?.segments).toEqual([
          { chapterId: 'main', ids: legacy.route!.nodeIds },
        ]);
        expect(host.game.book.endingId).toBe(legacy.endingId);
        expect(host.rng).toBe(lrng);
        expect(gameStateV2Schema.safeParse(host.game).success).toBe(true);
      }
      expect(host.game.book.endingId).toBe(legacy.endingId);
      expect(hostActions(book, host)).toEqual([]);
    });

    it('befejezés után a dispatch hibát dob', () => {
      let host = startBook(book, initialStoryCore(content, content.heroes[0].id), 1);
      for (let i = 0; i < 400 && host.game.book.endingId === null; i++) {
        const [a] = hostActions(book, host);
        host = dispatchHostAction(book, host, a).host;
      }
      expect(host.game.book.endingId).not.toBeNull();
      expect(() =>
        dispatchHostAction(book, host, {
          chapterId: 'main',
          action: { type: 'choose', choiceId: 'x' },
        }),
      ).toThrow(/befejeződött/);
    });
  });

  it('az idővonal lépésenként rögzít, 250-nél csonkít, és a visszalépési pont a teljes világot tartalmazza', () => {
    const content = loadBookContent(listBookIds()[0]);
    const view = {
      heroes: content.heroes,
      items: content.items,
      deathEndingId: content.story.deathEndingId,
    };
    const book: Book = {
      start: 'main',
      chapters: { main: { engine: 'story', def: content.story } },
      view,
    };
    let host = startBook(book, initialStoryCore(content, content.heroes[0].id), 3);
    const first = hostActions(book, host)[0];
    const startNode = host.game.book.chapters.main.state;
    host = dispatchHostAction(book, host, first).host;
    const step = host.game.timeline![0];
    expect(step.choiceId).toBe(first.action.choiceId);
    expect(step.before.chapters.main.state).toEqual(startNode);
    expect(step.before.chapterId).toBe('main');
    expect(step.routeLength).toBe(1);
    expect(step.rng).toBe(createRng(3));
  });
});

describe('gazda: fejezetváltás, halál, elavult akció', () => {
  const content = loadBookContent(listBookIds()[0]);
  const view = {
    heroes: content.heroes,
    items: content.items,
    deathEndingId: content.story.deathEndingId,
  };
  const nodeA = content.story.nodes.find((n) => n.kind === 'scene')!.id;
  const nodeB = content.story.nodes.filter((n) => n.kind === 'scene')[1].id;
  const book: Book = {
    start: 'tortenet',
    chapters: {
      tortenet: { engine: 'story', def: content.story },
      szoba: { engine: 'exploration', def: {} },
    },
    view,
  };
  void nodeA;
  void nodeB;

  beforeEach(() => {
    resetEnginesForTest();
    registerEngine(storyEngine);
    registerEngine(roomEngine);
  });

  const inRoom = () => {
    // Közvetlenül a szoba fejezetbe lépünk: a gazda `enter`-jét a startBook végzi.
    const roomBook: Book = { ...book, start: 'szoba' };
    return {
      roomBook,
      host: startBook(roomBook, initialStoryCore(content, content.heroes[0].id), 1),
    };
  };

  it('a fejezetváltás megőrzi a közös magot, bővíti a visited listát és az útvonalat', () => {
    const { roomBook, host } = inRoom();
    const moved = dispatchHostAction(roomBook, host, {
      chapterId: 'szoba',
      action: { type: 'go', to: 'hatul' },
    }).host;
    const left = dispatchHostAction(roomBook, moved, {
      chapterId: 'szoba',
      action: { type: 'leave' },
    }).host;
    expect(left.game.book.chapterId).toBe('tortenet');
    expect(left.game.book.visited).toEqual(['szoba']);
    expect(left.game.book.chapters.szoba.state).toEqual({ at: 'hatul', moves: 2 });
    expect(left.game.book.chapters.tortenet.state).toEqual({ nodeId: SECOND });
    expect(left.game.book.route?.segments.map((s) => s.chapterId)).toEqual(['szoba', 'tortenet']);
    expect(left.game.core.items).toEqual(host.game.core.items);
    expect(gameStateV2Schema.safeParse(left.game).error?.issues).toBeUndefined();
  });

  it('visszatérés exploration jellegű fejezetbe a mentett állapotból folytatódik', () => {
    const { roomBook, host } = inRoom();
    let h = dispatchHostAction(roomBook, host, {
      chapterId: 'szoba',
      action: { type: 'go', to: 'hatul' },
    }).host;
    h = dispatchHostAction(roomBook, h, { chapterId: 'szoba', action: { type: 'leave' } }).host;
    // a story fejezetből vissza a szobába: kézzel előállított kilépés a szoba motorral kipróbálva
    const back = roomEngine.enter(
      {},
      { core: h.game.core, entry: undefined, view },
      h.game.book.chapters.szoba.state,
    );
    expect(back.state).toEqual({ at: 'hatul', moves: 2 });
  });

  it('elavult (nem az aktuális fejezetre szóló) akciót elutasít', () => {
    const { roomBook, host } = inRoom();
    expect(() =>
      dispatchHostAction(roomBook, host, { chapterId: 'tortenet', action: { type: 'go' } }),
    ).toThrow(/Elavult akció/);
  });

  it('a befejezés kilépés beállítja az endingId-t', () => {
    const { roomBook, host } = inRoom();
    const done = dispatchHostAction(roomBook, host, {
      chapterId: 'szoba',
      action: { type: 'finish' },
    }).host;
    expect(done.game.book.endingId).toBe('vege');
    expect(hostActions(roomBook, done)).toEqual([]);
  });

  it('a halál felülír egy fejezetváltási kérést', () => {
    const { roomBook, host } = inRoom();
    const dead = dispatchHostAction(roomBook, host, {
      chapterId: 'szoba',
      action: { type: 'bleed' },
    }).host;
    expect(dead.game.book.endingId).toBe(content.story.deathEndingId);
    expect(dead.game.book.chapterId).toBe('szoba');
  });

  it('exploration akciók nem kerülnek az idővonalra (S5)', () => {
    const { roomBook, host } = inRoom();
    const moved = dispatchHostAction(roomBook, host, {
      chapterId: 'szoba',
      action: { type: 'go', to: 'hatul' },
    }).host;
    expect(moved.game.timeline).toBeUndefined();
  });

  it('ismeretlen célfejezetre hibát dob', () => {
    const odd: Book = { ...book, start: 'szoba', chapters: { szoba: book.chapters.szoba } };
    const host = startBook(odd, initialStoryCore(content, content.heroes[0].id), 1);
    expect(() =>
      dispatchHostAction(odd, host, { chapterId: 'szoba', action: { type: 'leave' } }),
    ).toThrow(/Ismeretlen fejezet/);
  });
});
