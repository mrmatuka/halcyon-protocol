import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { loadBook, type BookFiles } from '../../src/engine/host/loadBook';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import { resetEnginesForTest } from '../../src/engine/host/registry';
import { solveBook } from '../../src/engine/host/solver';
import { initialStoryCore } from '../../src/engine/story/chapterEngine';
import { storySchema } from '../../src/engine/schema';

const DIR = join(__dirname, '../fixtures/exploration/proba-szoba');
const read = (n: string): unknown => JSON.parse(readFileSync(join(DIR, n), 'utf8'));
const files = (): BookFiles => ({
  manifest: read('manifest.json') as BookFiles['manifest'],
  heroes: read('heroes.json'),
  items: read('items.json'),
  chapters: read('chapters.json'),
  files: {
    'bevezeto.json': read('bevezeto.json'),
    'szoba.json': read('szoba.json'),
    'vege.json': read('vege.json'),
  },
});

describe('próbaszoba (E7.1)', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  it('a tartalom hibátlanul betöltődik és validálódik', () => {
    const loaded = loadBook(files());
    expect(loaded.errors).toEqual([]);
    expect(loaded.book.view.deathEndingId).toBe('idovege');
    expect(Object.keys(loaded.book.chapters)).toEqual(['bevezeto', 'szoba', 'vege']);
  });

  it('megoldható és elakadásmentes; a tanúút nem hosszabb a szándékolt 14 lépésnél', () => {
    const { book } = loadBook(files());
    const intro = storySchema.parse(book.chapters.bevezeto.def);
    const core = initialStoryCore(
      { heroes: [...book.view.heroes], items: [...book.view.items], story: intro },
      'proba_hos',
    );
    const r = solveBook(book, core, { answers: (id) => (id === 'szef_kod' ? '1927' : undefined) });
    expect(r.status).toBe('solvable');
    expect(r.stuck).toEqual([]);
    expect(r.endings).toContain('szabadulas');
    expect(r.witness.length).toBeLessThanOrEqual(14);
  }, 60_000);

  it('helyes kód nélkül nem oldható meg', () => {
    const { book } = loadBook(files());
    const intro = storySchema.parse(book.chapters.bevezeto.def);
    const core = initialStoryCore(
      { heroes: [...book.view.heroes], items: [...book.view.items], story: intro },
      'proba_hos',
    );
    expect(solveBook(book, core, {}).status).toBe('unsolvable');
  }, 60_000);
});

describe('próbaszoba: éjféli határidő', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  it('a manifest határidője betöltődik, a kezdő óra 23:00', () => {
    const { book } = loadBook(files());
    expect(book.clock?.start).toBe(1380);
    expect(book.clock?.deadlines.map((d) => d.id)).toEqual(['ejfel']);
  });

  it('a hibás kódok időköltsége az éjfél elérésekor idovege befejezést okoz', () => {
    const { book } = loadBook(files());
    const intro = storySchema.parse(book.chapters.bevezeto.def);
    const core = initialStoryCore(
      { heroes: [...book.view.heroes], items: [...book.view.items], story: intro },
      'proba_hos',
    );
    const r = solveBook(book, core, { answers: (id) => (id === 'szef_kod' ? '1927' : undefined) });
    expect(r.endings).toContain('idovege');
  }, 60_000);
});
