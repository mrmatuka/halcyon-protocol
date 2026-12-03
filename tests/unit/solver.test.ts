import { beforeEach, describe, expect, it } from 'vitest';
import type { Book } from '../../src/engine/host/host';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import { resetEnginesForTest } from '../../src/engine/host/registry';
import { solveBook } from '../../src/engine/host/solver';
import { explorationSchema } from '../../src/engine/explore/schema';
import { puzzleHash } from '../../src/engine/explore/puzzle';
import { initialStoryCore } from '../../src/engine/story/chapterEngine';
import { sampleHeroes, sampleItems, sampleStory } from '../fixtures/sampleContent';

const SALT = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const L = (hu: string) => ({ hu });
const rect = { type: 'rect' as const, x: 0, y: 0, w: 10, h: 10 };

/** Kis szoba: kód → kulcs, kulcs → ajtó, ajtó → kijárat a story fejezetbe. `trap`: a kulcs szemetesbe dobható. */
function room(opts: { trap?: boolean; noExit?: boolean } = {}) {
  return explorationSchema.parse({
    start: 'szoba',
    locations: [
      {
        id: 'szoba',
        title: L('Szoba'),
        image: 'images/a.jpg',
        exits: opts.noExit
          ? []
          : [
              {
                id: 'ki',
                label: L('Ki'),
                to: 'szoba',
                area: rect,
                visible: { type: 'objectState', object: 'ajto', state: 'nyitva' },
                effects: [{ type: 'goToChapter', chapterId: 'vege' }],
              },
            ],
        hotspots: [
          { id: 'h1', object: 'ajto', area: { ...rect, x: 20 } },
          { id: 'h2', object: 'szef', area: { ...rect, x: 40 } },
          ...(opts.trap ? [{ id: 'h3', object: 'szemetes', area: { ...rect, x: 60 } }] : []),
        ],
      },
    ],
    objects: [
      {
        id: 'ajto',
        name: L('Ajtó'),
        initial: 'zarva',
        states: [
          { id: 'zarva', text: L('Zárt.') },
          { id: 'nyitva', text: L('Nyitva.') },
        ],
        interactions: [
          {
            id: 'nyit',
            verb: 'use',
            item: 'kulcs',
            state: 'zarva',
            text: L('Kinyílik.'),
            setState: 'nyitva',
            effects: [{ type: 'removeItem', itemId: 'kulcs' }],
          },
        ],
      },
      {
        id: 'szef',
        name: L('Széf'),
        initial: 'zarva',
        states: [
          { id: 'zarva', text: L('Zárt.') },
          { id: 'nyitva', text: L('Nyitva.') },
        ],
        interactions: [{ id: 'kod', verb: 'input', puzzle: 'kod', state: 'zarva' }],
      },
      ...(opts.trap
        ? [
            {
              id: 'szemetes',
              name: L('Szemetes'),
              initial: 'a',
              states: [{ id: 'a', text: L('Szemetes.') }],
              interactions: [
                {
                  id: 'dob',
                  verb: 'use',
                  item: 'kulcs',
                  text: L('Bedobod.'),
                  effects: [{ type: 'removeItem', itemId: 'kulcs' }],
                },
              ],
            },
          ]
        : []),
    ],
    combinations: [],
    puzzles: [
      {
        id: 'kod',
        kind: 'digits',
        length: 3,
        prompt: L('Kód?'),
        salt: SALT,
        hashes: [puzzleHash(SALT, '731')],
        onSolve: {
          text: L('Kattan.'),
          setState: 'nyitva',
          effects: [{ type: 'addItem', itemId: 'kulcs' }],
        },
        onFail: { text: L('Nem enged.') },
      },
    ],
  });
}

const view = { heroes: sampleHeroes, items: sampleItems, deathEndingId: sampleStory.deathEndingId };
const bookOf = (def: ReturnType<typeof room>): Book => ({
  start: 'szoba',
  chapters: { szoba: { engine: 'exploration', def }, vege: { engine: 'story', def: sampleStory } },
  view,
});
const core = () =>
  initialStoryCore(
    { heroes: sampleHeroes, items: sampleItems, story: sampleStory },
    sampleHeroes[0].id,
  );
const answers = (id: string) => (id === 'kod' ? '731' : undefined);

describe('megoldó', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  it('megoldható: tanúút a helyes kóddal, nem-halál befejezésig; az útvonal a szándékolt', () => {
    const r = solveBook(bookOf(room()), core(), { answers });
    expect(r.status).toBe('solvable');
    const kinds = r.witness.map((w) => (w.action as { type: string }).type);
    expect(kinds.slice(0, 3)).toEqual(['input', 'interact', 'move']);
    expect((r.witness[0].action as unknown as { value: string }).value).toBe('731');
    expect(r.endings.some((e) => e !== sampleStory.deathEndingId)).toBe(true);
    expect(r.stuck).toEqual([]);
  });

  it('a helyes válasz nélkül a feladvány nem oldható meg: unsolvable', () => {
    const r = solveBook(bookOf(room()), core(), {});
    expect(r.status).toBe('unsolvable');
    expect(r.witness).toEqual([]);
  });

  it('kijárat nélküli szoba: unsolvable, a start állapot elakadás', () => {
    const r = solveBook(bookOf(room({ noExit: true })), core(), { answers });
    expect(r.status).toBe('unsolvable');
    expect(r.stuck.length).toBeGreaterThan(0);
  });

  it('elakadási állapot: az egyetlen kulcs elpazarolható; a megoldó megnevezi az ágat', () => {
    const r = solveBook(bookOf(room({ trap: true })), core(), { answers });
    expect(r.status).toBe('solvable');
    expect(r.stuck.length).toBeGreaterThan(0);
    const worst = r.stuck[0].path.map((p) => JSON.stringify(p.action));
    expect(worst.some((a) => a.includes('szemetes'))).toBe(true);
  });

  it('kis állapotkeretnél inconclusive, nem „megoldható”', () => {
    const r = solveBook(bookOf(room()), core(), { answers, maxStates: 2 });
    expect(r.status).not.toBe('solvable');
    expect(r.status).toBe('inconclusive');
    expect(r.stuck).toEqual([]);
  });

  it('determinisztikus: ugyanaz a bemenet, ugyanaz az eredmény', () => {
    const a = solveBook(bookOf(room({ trap: true })), core(), { answers });
    const b = solveBook(bookOf(room({ trap: true })), core(), { answers });
    expect(a).toEqual(b);
  });
});
