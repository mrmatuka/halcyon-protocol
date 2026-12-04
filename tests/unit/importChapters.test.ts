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
  it('exploration fejezetet elfogad (a gazda lejátssza)', () => {
    expect(() => assertPlayableChapters(chapters('exploration'))).not.toThrow();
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

describe('kiadás: fejezetes könyv (E8.1)', () => {
  it('a publikáló eszköz 2-es minimális motorral kiadja, az answers.json nélkül, és az app visszaolvassa', async () => {
    const { buildBookRelease } = await import('../../tools/lib/bookPublication');
    const { unzipSync } = await import('fflate');
    const { release, archive } = await buildBookRelease('adventures/_proba-szoba', 'proba-szoba');
    expect(release.minEngineVersion).toBe(2);
    const names = Object.keys(unzipSync(archive));
    expect(names).toEqual(
      expect.arrayContaining(['chapters.json', 'manifest.json', 'szoba.json', 'bevezeto.json']),
    );
    expect(names).not.toContain('answers.json');
    const book = await importAdventure(new Blob([Uint8Array.from(archive)]));
    expect(book.manifest.id).toBe('proba-szoba');
    expect(book.combined?.chapters).toBeDefined();
  });

  it('a csak story könyv továbbra is 1-es minimális motorral készül', async () => {
    const { buildBookRelease } = await import('../../tools/lib/bookPublication');
    const { release } = await buildBookRelease('adventures/csendes-jel', 'csendes-jel');
    expect(release.minEngineVersion).toBe(1);
  });
});
