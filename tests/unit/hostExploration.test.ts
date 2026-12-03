import { beforeEach, describe, expect, it } from 'vitest';
import { dispatchHostAction, hostActions, startBook, type Book } from '../../src/engine/host/host';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import { resetEnginesForTest } from '../../src/engine/host/registry';
import { explorationSchema } from '../../src/engine/explore/schema';
import { gameStateV2Schema } from '../../src/engine/state/gameStateV2';
import { sampleHeroes, sampleItems, sampleStory } from '../fixtures/sampleContent';
import { initialStoryCore } from '../../src/engine/story/chapterEngine';

const L = (hu: string) => ({ hu });
const room = explorationSchema.parse({
  start: 'elol',
  locations: [
    {
      id: 'elol',
      title: L('Elöl'),
      image: 'images/a.jpg',
      exits: [
        {
          id: 'hatra',
          label: L('Hátra'),
          to: 'hatul',
          area: { type: 'rect', x: 0, y: 0, w: 10, h: 10 },
        },
        {
          id: 'ki',
          label: L('Ki'),
          to: 'elol',
          area: { type: 'rect', x: 20, y: 0, w: 10, h: 10 },
          effects: [{ type: 'goToChapter', chapterId: 'tortenet' }],
        },
      ],
      hotspots: [],
    },
    { id: 'hatul', title: L('Hátul'), image: 'images/b.jpg', exits: [], hotspots: [] },
  ],
  objects: [],
  combinations: [],
  puzzles: [],
});

describe('exploration ↔ story fejezetváltás állapotmegőrzéssel (E4.5)', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  it('a szoba állapota megmarad a történet-fejezet alatt, visszatéréskor onnan folytatódik', () => {
    const story = structuredClone(sampleStory);
    const first = story.nodes.find((n) => n.id === story.startNodeId)!;
    if (first.kind !== 'scene') throw new Error('nem jelenet');
    const simple = first.choices.find((c) => !('check' in c) && !c.condition)!;
    if ('check' in simple) throw new Error();
    simple.target = 'chapter:szoba#hatul';

    const view = { heroes: sampleHeroes, items: sampleItems, deathEndingId: story.deathEndingId };
    const book: Book = {
      start: 'szoba',
      chapters: {
        szoba: { engine: 'exploration', def: room },
        tortenet: { engine: 'story', def: story },
      },
      view,
    };
    const core = initialStoryCore(
      { heroes: sampleHeroes, items: sampleItems, story },
      sampleHeroes[0].id,
    );
    let host = startBook(book, core, 3);
    const act = (id: string) =>
      hostActions(book, host).find(
        (h) =>
          (h.action as { exitId?: string; choiceId?: string }).exitId === id ||
          (h.action as { choiceId?: string }).choiceId === id,
      )!;

    host = dispatchHostAction(book, host, act('hatra')).host;
    expect(host.game.book.chapters.szoba.state).toMatchObject({ locationId: 'hatul' });
    // vissza a kezdőhelyre nem lehet (nincs kijárat), ezért a szoba állapotát kézzel tesszük „elöl”-re a váltás előtt
    host = {
      ...host,
      game: {
        ...host.game,
        book: {
          ...host.game.book,
          chapters: {
            ...host.game.book.chapters,
            szoba: {
              engine: 'exploration',
              v: 1,
              state: { ...(host.game.book.chapters.szoba.state as object), locationId: 'elol' },
            },
          },
        },
      },
    };
    host = dispatchHostAction(book, host, act('ki')).host;
    expect(host.game.book.chapterId).toBe('tortenet');
    expect(host.game.book.visited).toEqual(['szoba']);

    host = dispatchHostAction(book, host, act(simple.id)).host;
    expect(host.game.book.chapterId).toBe('szoba');
    // a megőrzött állapotból folytatódik, a belépési pont a helyszín
    expect(host.game.book.chapters.szoba.state).toMatchObject({
      locationId: 'hatul',
      visited: ['elol', 'hatul'],
    });
    expect(host.game.book.route?.segments.map((s) => s.chapterId)).toEqual([
      'szoba',
      'tortenet',
      'szoba',
    ]);
    expect(gameStateV2Schema.safeParse(host.game).error?.issues).toBeUndefined();
    // az exploration lépések nem kerülnek az idővonalra, a story lépés igen
    expect(host.game.timeline?.length).toBe(1);
  });
});
