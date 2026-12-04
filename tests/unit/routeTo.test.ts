import { describe, expect, it } from 'vitest';
import { routeTo } from '../../src/ui/explore/routeTo';

const loc = (id: string, exits: Array<[string, string, number]>) => ({
  id,
  exits: exits.map(([eid, to, minutes]) => ({ id: eid, to, cost: { minutes } })),
});
const def = {
  locations: [
    loc('a', [
      ['ab', 'b', 10],
      ['ac', 'c', 50],
    ]),
    loc('b', [
      ['ba', 'a', 10],
      ['bc', 'c', 10],
    ]),
    loc('c', [
      ['ca', 'a', 50],
      ['cb', 'b', 10],
    ]),
  ],
} as never;

describe('routeTo', () => {
  it('a legrövidebb (perc szerinti) utat adja', () => {
    expect(routeTo(def, 'a', 'c', new Set(['a', 'b', 'c']))).toEqual({
      exits: ['ab', 'bc'],
      minutes: 20,
    });
  });
  it('ismeretlen helyen nem vezet át', () => {
    expect(routeTo(def, 'a', 'c', new Set(['a', 'c']))).toEqual({ exits: ['ac'], minutes: 50 });
  });
  it('önmagához nincs út', () => {
    expect(routeTo(def, 'a', 'a', new Set(['a']))).toBeNull();
  });
});
