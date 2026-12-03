import { describe, expect, it } from 'vitest';
import {
  chaptersFileSchema,
  clockDeclarationSchema,
  normalizeChapters,
} from '../../src/engine/chapters';
import { adventureManifestSchema } from '../../src/platform/adventure';

const chapter = (id: string, engine = 'story', file = `story/${id}.json`) => ({ id, engine, file });

describe('chapters.json séma', () => {
  it('elfogadja a dokumentált példát', () => {
    const r = chaptersFileSchema.safeParse({
      start: 'bevezeto',
      chapters: [
        { ...chapter('bevezeto'), title: { hu: 'Bevezető' } },
        { ...chapter('szoba', 'exploration', 'explore/szoba.json'), entry: 'dolgozoszoba' },
        chapter('vege'),
      ],
      counters: [{ id: 'gyanu', min: 0, max: 10, start: 0, scope: 'run' }],
      flags: [{ id: 'ajto_nyitva', scope: 'run' }],
    });
    expect(r.success).toBe(true);
  });

  it('a counters és flags opcionális', () => {
    expect(chaptersFileSchema.safeParse({ start: 'a', chapters: [chapter('a')] }).success).toBe(
      true,
    );
  });

  it('elutasítja az üres fejezetlistát, az ismeretlen kezdőfejezetet és az ismétlődő azonosítót', () => {
    expect(chaptersFileSchema.safeParse({ start: 'a', chapters: [] }).success).toBe(false);
    expect(chaptersFileSchema.safeParse({ start: 'x', chapters: [chapter('a')] }).success).toBe(
      false,
    );
    expect(
      chaptersFileSchema.safeParse({
        start: 'a',
        chapters: [chapter('a'), chapter('a', 'story', 'b.json')],
      }).success,
    ).toBe(false);
  });

  it('ismeretlen motor betöltési hiba', () => {
    const r = chaptersFileSchema.safeParse({ start: 'a', chapters: [chapter('a', 'puzzle')] });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('motor');
  });

  it('elutasítja a veszélyes fájlútvonalat', () => {
    for (const file of ['../x.json', '/etc/x.json', 'story/x.txt', 'story\\x.json']) {
      expect(
        chaptersFileSchema.safeParse({ start: 'a', chapters: [chapter('a', 'story', file)] })
          .success,
      ).toBe(false);
    }
  });

  it('elutasítja az ismétlődő számláló- és flag-deklarációt, és a persistent hatókört', () => {
    const base = { start: 'a', chapters: [chapter('a')] };
    expect(
      chaptersFileSchema.safeParse({ ...base, counters: [{ id: 'g' }, { id: 'g' }] }).success,
    ).toBe(false);
    expect(
      chaptersFileSchema.safeParse({ ...base, flags: [{ id: 'f' }, { id: 'f' }] }).success,
    ).toBe(false);
    expect(
      chaptersFileSchema.safeParse({ ...base, flags: [{ id: 'f', scope: 'persistent' }] }).success,
    ).toBe(false);
  });
});

describe('normalizeChapters – a mai könyvek', () => {
  it('chapters.json nélkül egyetlen „main” story fejezetet ad', () => {
    expect(normalizeChapters(undefined)).toEqual({
      start: 'main',
      chapters: [{ id: 'main', engine: 'story', file: 'nodes.json' }],
      counters: [],
      flags: [],
    });
  });

  it('chapters.json esetén a deklarációk alapértékeit kitölti', () => {
    const n = normalizeChapters({
      start: 'a',
      chapters: [chapter('a')],
      counters: [{ id: 'g' }],
    });
    expect(n.start).toBe('a');
    expect(n.counters).toEqual([{ id: 'g', min: 0, scope: 'run' }]);
    expect(n.flags).toEqual([]);
  });

  it('érvénytelen bemenetre hibát dob', () => {
    expect(() => normalizeChapters({ start: 'x', chapters: [chapter('a')] })).toThrow();
  });
});

describe('óra modul deklaráció', () => {
  it('elfogadja a dokumentált alakot', () => {
    const r = clockDeclarationSchema.safeParse({
      start: 540,
      display: 'hhmm',
      deadlines: [
        { id: 'hazaer', at: 600, effects: [{ type: 'setFlag', flag: 'hazaert' }], once: true },
      ],
    });
    expect(r.success).toBe(true);
  });

  it('elutasítja a negatív időt, az ismeretlen megjelenítést és az ismétlődő határidőt', () => {
    expect(
      clockDeclarationSchema.safeParse({ start: -1, display: 'hhmm', deadlines: [] }).success,
    ).toBe(false);
    expect(
      clockDeclarationSchema.safeParse({ start: 0, display: 'napok', deadlines: [] }).success,
    ).toBe(false);
    const d = { id: 'a', at: 5, effects: [], once: true as const };
    expect(
      clockDeclarationSchema.safeParse({ start: 0, display: 'turns', deadlines: [d, d] }).success,
    ).toBe(false);
  });
});

describe('manifest – új mezők', () => {
  const base = {
    version: 1,
    id: 'proba',
    title: { hu: 'Próba' },
    description: { hu: 'Leírás' },
    genre: { hu: 'Rejtvény' },
    difficulty: 'normal',
    minutes: 10,
    defaultLocale: 'hu',
    statLabels: {},
    theme: {
      background: '#000000',
      surface: '#111111',
      accent: '#222222',
      text: '#ffffff',
      font: 'system',
    },
    characterMode: 'both',
  };

  it('a mai manifest érvényes marad', () => {
    expect(adventureManifestSchema.safeParse(base).success).toBe(true);
  });

  it('a characterMode felveheti a „none” értéket', () => {
    expect(adventureManifestSchema.safeParse({ ...base, characterMode: 'none' }).success).toBe(
      true,
    );
  });

  it('opcionális clock', () => {
    const clock = { start: 0, display: 'minutes', deadlines: [] };
    expect(adventureManifestSchema.safeParse({ ...base, clock }).success).toBe(true);
    expect(adventureManifestSchema.safeParse({ ...base, clock: { start: 0 } }).success).toBe(false);
  });

  it('nincs „engines” mező (a motorokat a fejezetek adják)', () => {
    expect(adventureManifestSchema.safeParse({ ...base, engines: ['story'] }).success).toBe(false);
  });
});
