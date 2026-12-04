import { describe, expect, it } from 'vitest';
import { evaluateCondition } from '../../src/engine/core/conditions';
import { applyEffect, applyEffects } from '../../src/engine/core/effects';
import {
  counterDeclarationSchema,
  flagDeclarationSchema,
} from '../../src/engine/core/declarations';
import {
  conditionSchema,
  effectSchema,
  gameStateSchema,
  type Condition,
  type GameState,
} from '../../src/engine/schema';
import { validateContent } from '../../src/engine/story/validate';
import { sampleHeroes, sampleItems, sampleStory } from '../fixtures/sampleContent';

/**
 * E1.3 – számlálók, nyomok és hatókör a közös magban (docs/engine-architecture.md 3.1–3.4).
 * A mag viselkedése változatlan marad, ha ezeket nem használják: a mezők opcionálisak.
 */
const baseState = (): GameState => ({
  heroId: 'dora',
  nodeId: 'n01_start',
  stats: { reflex: 7, technika: 10, kitartas: 8, szerencse: 8, eletero: 12 },
  maxHp: 12,
  items: [],
  flags: {},
  cardUsed: false,
  endingId: null,
});

describe('számláló-feltételek', () => {
  const at = (value: number): Condition => ({ type: 'counterAtLeast', counter: 'gyanu', value });
  const below = (value: number): Condition => ({ type: 'counterBelow', counter: 'gyanu', value });

  it('a hiányzó számláló 0-nak számít', () => {
    expect(evaluateCondition(at(0), baseState())).toBe(true);
    expect(evaluateCondition(at(1), baseState())).toBe(false);
    expect(evaluateCondition(below(1), baseState())).toBe(true);
    expect(evaluateCondition(below(0), baseState())).toBe(false);
  });

  it('counterAtLeast: egyenlőségnél igaz', () => {
    const state = { ...baseState(), counters: { gyanu: 3 } };
    expect(evaluateCondition(at(3), state)).toBe(true);
    expect(evaluateCondition(at(4), state)).toBe(false);
  });

  it('counterBelow: egyenlőségnél hamis', () => {
    const state = { ...baseState(), counters: { gyanu: 3 } };
    expect(evaluateCondition(below(3), state)).toBe(false);
    expect(evaluateCondition(below(4), state)).toBe(true);
  });

  it('csak a megnevezett számlálót nézi', () => {
    const state = { ...baseState(), counters: { masik: 9 } };
    expect(evaluateCondition(at(1), state)).toBe(false);
  });

  it('kombinálható all/any/not feltételekkel', () => {
    const state = { ...baseState(), counters: { gyanu: 2 } };
    expect(
      evaluateCondition(
        { type: 'all', conditions: [at(2), { type: 'not', condition: at(3) }] },
        state,
      ),
    ).toBe(true);
  });
});

describe('hasClue feltétel', () => {
  it('a megszerzett nyomra igaz, egyébként hamis', () => {
    const cond: Condition = { type: 'hasClue', clueId: 'level' };
    expect(evaluateCondition(cond, baseState())).toBe(false);
    expect(evaluateCondition(cond, { ...baseState(), clues: ['level'] })).toBe(true);
    expect(evaluateCondition(cond, { ...baseState(), clues: ['masik'] })).toBe(false);
  });
});

describe('changeCounter hatás', () => {
  it('a hiányzó számlálót 0-ról növeli', () => {
    const s = applyEffect(baseState(), { type: 'changeCounter', counter: 'gyanu', delta: 2 });
    expect(s.counters).toEqual({ gyanu: 2 });
  });

  it('csökkenthet, de alapból nem megy 0 alá', () => {
    const start = { ...baseState(), counters: { gyanu: 1 } };
    const s = applyEffect(start, { type: 'changeCounter', counter: 'gyanu', delta: -5 });
    expect(s.counters?.gyanu).toBe(0);
  });

  it('felső határ nélkül nem vág', () => {
    const s = applyEffect(baseState(), { type: 'changeCounter', counter: 'gyanu', delta: 999 });
    expect(s.counters?.gyanu).toBe(999);
  });

  it('a deklarált tartományra vág (min és max)', () => {
    const bounds = { gyanu: { min: 2, max: 5 } };
    const up = applyEffect(
      { ...baseState(), counters: { gyanu: 4 } },
      { type: 'changeCounter', counter: 'gyanu', delta: 10 },
      bounds,
    );
    const down = applyEffect(
      { ...baseState(), counters: { gyanu: 4 } },
      { type: 'changeCounter', counter: 'gyanu', delta: -10 },
      bounds,
    );
    expect(up.counters?.gyanu).toBe(5);
    expect(down.counters?.gyanu).toBe(2);
  });

  it('más számlálót nem érint', () => {
    const start = { ...baseState(), counters: { gyanu: 1, ido: 7 } };
    const s = applyEffect(start, { type: 'changeCounter', counter: 'gyanu', delta: 1 });
    expect(s.counters).toEqual({ gyanu: 2, ido: 7 });
  });

  it('nem módosítja a bemeneti állapotot', () => {
    const start = Object.freeze({ ...baseState(), counters: Object.freeze({ gyanu: 1 }) });
    const s = applyEffect(start, { type: 'changeCounter', counter: 'gyanu', delta: 1 });
    expect(start.counters.gyanu).toBe(1);
    expect(s).not.toBe(start);
  });
});

describe('setCounter hatás', () => {
  it('beállítja az értéket', () => {
    const s = applyEffect(baseState(), { type: 'setCounter', counter: 'gyanu', value: 4 });
    expect(s.counters).toEqual({ gyanu: 4 });
  });

  it('a deklarált tartományra vág', () => {
    const s = applyEffect(
      baseState(),
      { type: 'setCounter', counter: 'gyanu', value: 40 },
      { gyanu: { max: 10 } },
    );
    expect(s.counters?.gyanu).toBe(10);
  });

  it('0-ra állítható', () => {
    const start = { ...baseState(), counters: { gyanu: 6 } };
    const s = applyEffect(start, { type: 'setCounter', counter: 'gyanu', value: 0 });
    expect(s.counters?.gyanu).toBe(0);
  });
});

describe('addClue hatás', () => {
  it('hozzáadja a nyomot, a megszerzés sorrendjében', () => {
    let s = applyEffect(baseState(), { type: 'addClue', clueId: 'level' });
    s = applyEffect(s, { type: 'addClue', clueId: 'tabla' });
    expect(s.clues).toEqual(['level', 'tabla']);
  });

  it('idempotens: ugyanaz a nyom nem kerül kétszer a listára', () => {
    let s = applyEffect(baseState(), { type: 'addClue', clueId: 'level' });
    s = applyEffect(s, { type: 'addClue', clueId: 'level' });
    expect(s.clues).toEqual(['level']);
  });

  it('nem módosítja a bemeneti állapotot', () => {
    const start = Object.freeze({ ...baseState(), clues: Object.freeze(['level']) as string[] });
    applyEffect(start, { type: 'addClue', clueId: 'tabla' });
    expect(start.clues).toEqual(['level']);
  });
});

describe('applyEffects – a tartomány-deklaráció átadása', () => {
  it('a sorozat minden hatására érvényes a tartomány (nem az index kerül a harmadik paraméterbe)', () => {
    const s = applyEffects(
      baseState(),
      [
        { type: 'changeCounter', counter: 'gyanu', delta: 8 },
        { type: 'changeCounter', counter: 'gyanu', delta: 8 },
      ],
      { gyanu: { max: 10 } },
    );
    expect(s.counters?.gyanu).toBe(10);
  });

  it('tartomány nélkül is működik, és a sorrendet megtartja', () => {
    const s = applyEffects(baseState(), [
      { type: 'setCounter', counter: 'gyanu', value: 3 },
      { type: 'changeCounter', counter: 'gyanu', delta: 2 },
      { type: 'addClue', clueId: 'level' },
    ]);
    expect(s.counters).toEqual({ gyanu: 5 });
    expect(s.clues).toEqual(['level']);
  });
});

describe('a meglévő hatások viselkedése változatlan', () => {
  it('a számláló nélküli állapot nem kap counters/clues kulcsot', () => {
    const s = applyEffects(baseState(), [
      { type: 'changeStat', stat: 'eletero', delta: -1 },
      { type: 'addItem', itemId: 'kulcs' },
      { type: 'setFlag', flag: 'x' },
    ]);
    expect('counters' in s).toBe(false);
    expect('clues' in s).toBe(false);
  });
});

describe('séma – feltételek és hatások', () => {
  it('elfogadja az új feltételeket', () => {
    expect(
      conditionSchema.safeParse({ type: 'counterAtLeast', counter: 'gyanu', value: 2 }).success,
    ).toBe(true);
    expect(
      conditionSchema.safeParse({ type: 'counterBelow', counter: 'gyanu', value: 2 }).success,
    ).toBe(true);
    expect(conditionSchema.safeParse({ type: 'hasClue', clueId: 'level' }).success).toBe(true);
  });

  it('elutasítja a hibás feltételeket', () => {
    expect(
      conditionSchema.safeParse({ type: 'counterAtLeast', counter: 'gyanu', value: 1.5 }).success,
    ).toBe(false);
    expect(
      conditionSchema.safeParse({ type: 'counterAtLeast', counter: 'Gyanu', value: 1 }).success,
    ).toBe(false);
    expect(conditionSchema.safeParse({ type: 'hasClue', clueId: 'level', extra: 1 }).success).toBe(
      false,
    );
  });

  it('elfogadja az új hatásokat', () => {
    expect(
      effectSchema.safeParse({ type: 'changeCounter', counter: 'gyanu', delta: -1 }).success,
    ).toBe(true);
    expect(effectSchema.safeParse({ type: 'setCounter', counter: 'gyanu', value: 0 }).success).toBe(
      true,
    );
    expect(effectSchema.safeParse({ type: 'addClue', clueId: 'level' }).success).toBe(true);
  });

  it('elutasítja a hibás hatásokat (0 változás, tört érték)', () => {
    expect(
      effectSchema.safeParse({ type: 'changeCounter', counter: 'gyanu', delta: 0 }).success,
    ).toBe(false);
    expect(
      effectSchema.safeParse({ type: 'changeCounter', counter: 'gyanu', delta: 0.5 }).success,
    ).toBe(false);
    expect(
      effectSchema.safeParse({ type: 'setCounter', counter: 'gyanu', value: 1.5 }).success,
    ).toBe(false);
    expect(effectSchema.safeParse({ type: 'addClue', clueId: '' }).success).toBe(false);
  });
});

describe('séma – játékállapot', () => {
  it('a számláló és nyom nélküli (mai) állapot érvényes marad', () => {
    expect(gameStateSchema.safeParse(baseState()).success).toBe(true);
  });

  it('elfogadja a számlálókat és nyomokat', () => {
    const state = { ...baseState(), counters: { gyanu: 2 }, clues: ['level', 'tabla'] };
    expect(gameStateSchema.safeParse(state).success).toBe(true);
  });

  it('elutasítja a tört számlálót és az ismétlődő nyomot', () => {
    expect(gameStateSchema.safeParse({ ...baseState(), counters: { gyanu: 1.5 } }).success).toBe(
      false,
    );
    expect(gameStateSchema.safeParse({ ...baseState(), clues: ['level', 'level'] }).success).toBe(
      false,
    );
  });

  it('az idővonal ellenőrzőpontja is hordozhatja őket', () => {
    const { nodeId, stats, maxHp, items, flags, cardUsed, endingId, heroId } = baseState();
    const state = {
      ...baseState(),
      timeline: [
        {
          before: {
            heroId,
            nodeId,
            stats,
            maxHp,
            items,
            flags,
            cardUsed,
            endingId,
            counters: { gyanu: 1 },
            clues: ['level'],
          },
          rng: 1,
          routeLength: 1,
          choiceId: 'c1',
          target: 'n02',
          outcome: 'chosen' as const,
        },
      ],
    };
    expect(gameStateSchema.safeParse(state).success).toBe(true);
  });
});

describe('deklarációk és hatókör (scope)', () => {
  it('a számláló alapértékei: min 0, hatókör run', () => {
    const parsed = counterDeclarationSchema.parse({ id: 'gyanu' });
    expect(parsed).toMatchObject({ id: 'gyanu', min: 0, scope: 'run' });
    expect(parsed.start ?? 0).toBe(0);
  });

  it('elfogadja a teljes deklarációt', () => {
    const parsed = counterDeclarationSchema.parse({
      id: 'gyanu',
      min: 0,
      max: 10,
      start: 3,
      scope: 'run',
    });
    expect(parsed).toMatchObject({ max: 10, start: 3 });
  });

  it('a knowledge hatókör elfogadott (Időhurok)', () => {
    expect(counterDeclarationSchema.parse({ id: 'hurok', scope: 'knowledge' }).scope).toBe(
      'knowledge',
    );
    expect(flagDeclarationSchema.parse({ id: 'tudom', scope: 'knowledge' }).scope).toBe(
      'knowledge',
    );
  });

  it('a persistent hatókör fenntartott: elutasítja', () => {
    const r = counterDeclarationSchema.safeParse({ id: 'tudas', scope: 'persistent' });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('fenntartott');
    expect(flagDeclarationSchema.safeParse({ id: 'tudas', scope: 'persistent' }).success).toBe(
      false,
    );
  });

  it('elutasítja az ellentmondó tartományt', () => {
    expect(counterDeclarationSchema.safeParse({ id: 'g', min: 5, max: 2 }).success).toBe(false);
    expect(counterDeclarationSchema.safeParse({ id: 'g', min: 0, max: 5, start: 9 }).success).toBe(
      false,
    );
    expect(counterDeclarationSchema.safeParse({ id: 'g', min: -1 }).success).toBe(false);
  });

  it('a flag-deklaráció alapértelmezett hatóköre run', () => {
    expect(flagDeclarationSchema.parse({ id: 'ajto_nyitva' })).toMatchObject({ scope: 'run' });
  });
});

describe('story-tartalom ellenőrzés: a számlálók és nyomok még nem használhatók (E2-ig)', () => {
  const withChoice = (patch: Record<string, unknown>) => {
    const story = structuredClone(sampleStory);
    const scene = story.nodes.find(
      (n) => n.kind === 'scene' && n.choices.some((c) => !('check' in c)),
    );
    if (!scene || scene.kind !== 'scene') throw new Error('nincs egyszerű választás a mintában');
    const choice = scene.choices.find((c) => !('check' in c))!;
    Object.assign(choice, patch);
    return { heroes: sampleHeroes, items: sampleItems, story };
  };

  it('jelzi a számláló-feltételt', () => {
    const errors = validateContent(
      withChoice({ condition: { type: 'counterAtLeast', counter: 'gyanu', value: 1 } }),
    );
    expect(
      errors.some((e) => e.message.includes('gyanu') && e.message.includes('még nem támogatott')),
    ).toBe(true);
  });

  it('jelzi a nyom-feltételt és az új hatásokat', () => {
    const cond = validateContent(withChoice({ condition: { type: 'hasClue', clueId: 'level' } }));
    expect(cond.some((e) => e.message.includes('level'))).toBe(true);
    const eff = validateContent(
      withChoice({
        effects: [
          { type: 'changeCounter', counter: 'gyanu', delta: 1 },
          { type: 'setCounter', counter: 'ido', value: 2 },
          { type: 'addClue', clueId: 'level' },
        ],
      }),
    );
    expect(eff).toHaveLength(3);
  });

  it('a mintatartalom továbbra is hibátlan', () => {
    expect(
      validateContent({ heroes: sampleHeroes, items: sampleItems, story: sampleStory }),
    ).toEqual([]);
  });
});
