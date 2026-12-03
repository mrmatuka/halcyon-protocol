import { describe, expect, it } from 'vitest';
import { migrateV1ToV2 } from '../../src/engine/migrations/v1ToV2';
import {
  deserializeGameToV2,
  serializeGame,
  serializeGameV2,
} from '../../src/engine/serialization';
import type { GameState } from '../../src/engine/schema';

const v1: GameState = {
  heroId: 'dora',
  nodeId: 'n02',
  route: { nodeIds: ['n01', 'n02'], partial: false },
  stats: { eletero: 9, reflex: 7 },
  maxHp: 12,
  items: ['kulcs'],
  flags: { latta: true },
  cardUsed: false,
  endingId: null,
};

describe('mentés v2', () => {
  it('a v2 szöveg oda-vissza azonos, és nem jelöli migráltnak', () => {
    const { state } = migrateV1ToV2(v1, 123);
    const json = serializeGameV2(state, 123);
    expect(JSON.parse(json).version).toBe(2);
    const out = deserializeGameToV2(json);
    expect(out).toEqual({ state, rng: 123, migrated: false });
  });

  it('a v1 szöveget lustán, memóriában migrálja (a bemenet változatlan)', () => {
    const json = serializeGame(v1, 99);
    const before = json;
    const out = deserializeGameToV2(json);
    expect(out.migrated).toBe(true);
    expect(out.rng).toBe(99);
    expect(out.state).toEqual(migrateV1ToV2(v1, 99).state);
    expect(json).toBe(before);
  });

  it('ismeretlen verzióra, sérült JSON-ra és érvénytelen v2 állapotra hibát dob', () => {
    expect(() => deserializeGameToV2('{"version":3,"state":{},"rng":1}')).toThrow(/verzió/);
    expect(() => deserializeGameToV2('{hibas')).toThrow();
    expect(() => deserializeGameToV2('{"version":2,"state":{},"rng":1}')).toThrow();
    expect(() => deserializeGameToV2('{}')).toThrow(/verzió/);
  });

  it('a v2 író érvénytelen állapotot nem szerializál', () => {
    const { state } = migrateV1ToV2(v1, 1);
    expect(() =>
      serializeGameV2({ ...state, core: { ...state.core, items: ['a', 'a'] } }, 1),
    ).toThrow();
  });
});
