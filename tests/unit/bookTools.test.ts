import { describe, expect, it } from 'vitest';
import { checkBook, readBookFiles, simulateBook } from '../../tools/lib/bookTools';

const DIR = 'tests/fixtures/exploration/proba-szoba';
const answers = (id: string) => (id === 'szef_kod' ? '1927' : undefined);

describe('könyv-eszközök', () => {
  it('a próbaszoba átmegy az ellenőrzésen, nincs jelzett probléma', () => {
    const r = checkBook(readBookFiles(DIR), answers);
    expect(r.problems).toEqual([]);
    expect(r.solver?.status).toBe('solvable');
    expect(r.unreachedEndings).toEqual([]);
  }, 60_000);

  it('válasz nélkül a feladvány miatt a könyv megoldhatatlan, problémát jelez', () => {
    const r = checkBook(readBookFiles(DIR), () => undefined);
    expect(r.problems.join('\n')).toContain('nem megoldható');
  }, 60_000);

  it('a szimuláció determinisztikus és minden futás befejezésre jut vagy holtpont', () => {
    const { loaded } = checkBook(readBookFiles(DIR), answers);
    const a = simulateBook(loaded, answers, 30);
    expect(a).toEqual(simulateBook(loaded, answers, 30));
    expect(Object.values(a.endings).reduce((x, y) => x + y, 0) + a.deadlocks).toBe(30);
  }, 60_000);
});
