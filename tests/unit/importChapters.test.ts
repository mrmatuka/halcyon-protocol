import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { assertPlayableChapters, importAdventure } from '../../src/platform/packages';

const chapters = (engine: string) => ({
  start: 'a',
  chapters: [{ id: 'a', engine, file: 'a.json' }],
});
const zip = (files: Record<string, unknown>) =>
  new Blob([
    Uint8Array.from(
      zipSync(
        Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(JSON.stringify(v))])),
      ),
    ),
  ]);

describe('ZIP-import: fejezetes könyvek (E8.2)', () => {
  it('story fejezetet elfogad', () => {
    expect(() => assertPlayableChapters(chapters('story'))).not.toThrow();
  });
  it('ismeretlen motornál érthető hibát ad', () => {
    expect(() => assertPlayableChapters(chapters('puzzle'))).toThrow(/frissítsd az alkalmazást/);
  });
  it('exploration fejezetnél (még nem játszható) szintén frissítést kér', () => {
    expect(() => assertPlayableChapters(chapters('exploration'))).toThrow(
      /frissítsd az alkalmazást/,
    );
  });
  it('érvénytelen chapters.json hibát ad', () => {
    expect(() => assertPlayableChapters({ nope: true })).toThrow(/chapters\.json/);
  });
  it('az importáló a csomagban lévő chapters.json miatt a tartalom elemzése előtt elutasít', async () => {
    await expect(importAdventure(zip({ 'chapters.json': chapters('puzzle') }))).rejects.toThrow(
      /frissítsd az alkalmazást/,
    );
  });
});

describe('kiadás: fejezetes könyv védelme', () => {
  it('a publikáló eszköz megtagadja a chapters.json-os könyvet, amíg az app nem játssza le', async () => {
    const { buildBookRelease } = await import('../../tools/lib/bookPublication');
    await expect(
      buildBookRelease('tests/fixtures/exploration/proba-szoba', 'proba-szoba'),
    ).rejects.toThrow(/Multi-chapter/);
  });
});
