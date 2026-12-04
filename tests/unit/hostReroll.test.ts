import { beforeEach, describe, expect, it } from 'vitest';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import {
  dispatchHostAction,
  rerollWithCard,
  startBook,
  type Book,
  type HostState,
} from '../../src/engine/host/host';
import { resetEnginesForTest } from '../../src/engine/host/registry';
import { initialStoryCore } from '../../src/engine/story/chapterEngine';
import { sampleHeroes, sampleItems, sampleStory } from '../fixtures/sampleContent';

const heroes = [
  {
    ...sampleHeroes[0],
    card: {
      id: 'k',
      name: 'Kártya',
      description: 'Reflex automatikus siker.',
      options: [{ type: 'autoSuccess' as const, stats: ['reflex'] }],
    },
  },
];
const book: Book = {
  start: 'main',
  chapters: { main: { engine: 'story', def: sampleStory } },
  view: { heroes, items: sampleItems, deathEndingId: sampleStory.deathEndingId },
};
const core = () =>
  initialStoryCore({ heroes, items: sampleItems, story: sampleStory }, heroes[0].id);

function failedRun(): HostState {
  for (let seed = 1; seed < 400; seed++) {
    let h = startBook(book, core(), seed);
    h = dispatchHostAction(book, h, {
      chapterId: 'main',
      action: { type: 'choose', choiceId: 'c_bemegy' },
    }).host;
    const r = dispatchHostAction(book, h, {
      chapterId: 'main',
      action: { type: 'choose', choiceId: 'c_fut' },
    });
    if (r.host.game.timeline?.at(-1)?.outcome === 'failure') return r.host;
  }
  throw new Error('nincs kudarcos mag');
}

describe('rerollWithCard a gazdán', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  it('kudarcos próbát a kártyával újra végrehajt: siker, a kártya elhasznált, az idővonal rövidebb', () => {
    const failed = failedRun();
    const idx = failed.game.timeline!.length - 1;
    const r = rerollWithCard(book, failed, idx)!;
    expect(r).not.toBeNull();
    expect(r.host.game.core.cardUsed).toBe(true);
    expect(r.events.some((e) => e.type === 'check' && e.result.success)).toBe(true);
    expect(r.host.game.timeline!.at(-1)?.outcome).toBe('success');
    expect(r.host.game.timeline!.length).toBe(failed.game.timeline!.length);
  });

  it('nem kudarcos vagy nem létező lépésre null', () => {
    const failed = failedRun();
    expect(rerollWithCard(book, failed, 0)).toBeNull();
    expect(rerollWithCard(book, failed, 99)).toBeNull();
  });

  it('elhasznált kártyával nem ismételhető', () => {
    const failed = failedRun();
    const r = rerollWithCard(book, failed, failed.game.timeline!.length - 1)!;
    expect(rerollWithCard(book, r.host, r.host.game.timeline!.length - 1)).toBeNull();
  });
});
