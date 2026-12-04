import { describe, expect, it } from 'vitest';
import { answerHash, isHashedAnswer } from '../../src/engine/core/answers';
import { resetKeepingKnowledge } from '../../src/engine/core/knowledge';
import { createRng } from '../../src/engine/core/rng';
import {
  deductionEngine,
  deductionView,
  type DeductionAction,
  type DeductionState,
} from '../../src/engine/deduction/engine';
import { deductionSchema } from '../../src/engine/deduction/schema';
import { validateDeduction } from '../../src/engine/deduction/validate';
import type { CoreState } from '../../src/engine/state/gameStateV2';
import { SALT, sampleDeduction } from '../fixtures/deductionSample';

const def = deductionSchema.parse(sampleDeduction);
const view = { heroes: [], items: [] };
const core = (extra: Partial<CoreState> = {}): CoreState => ({
  items: [],
  flags: {},
  counters: {},
  clues: [],
  clock: 0,
  ...extra,
});

function run(actions: DeductionAction[], c = core(), entry: string | undefined = 'nap1') {
  let { state, core: cur } = deductionEngine.enter(def, { core: c, view, entry });
  const events: { type: string; text?: { hu: string } }[] = [];
  let exit;
  for (const a of actions) {
    const r = deductionEngine.applyAction(def, cur, state, a, createRng(1), view);
    state = r.state;
    cur = r.core;
    events.push(...(r.events as typeof events));
    exit = r.exit;
  }
  return { state, core: cur, events, exit };
}
const texts = (events: { type: string; text?: { hu: string } }[]) =>
  events.filter((e) => e.type === 'message').map((e) => e.text!.hu);

describe('rejtett válasz és tudás-hatókör', () => {
  it('az answerHash kulcsfüggő', () => {
    expect(answerHash(SALT, 'a', 'x')).not.toBe(answerHash(SALT, 'b', 'x'));
    expect(isHashedAnswer(SALT, 'a', 'x', [answerHash(SALT, 'a', 'x')])).toBe(true);
    expect(isHashedAnswer(SALT, 'a', 'y', [answerHash(SALT, 'a', 'x')])).toBe(false);
  });

  it('a hurok-újraindítás csak a knowledge elemeket és a nyomokat tartja meg', () => {
    const initial = core({ flags: { a: false }, counters: { n: 0 }, clock: 360 });
    const current = core({
      items: ['kulcs'],
      flags: { a: true, tudom: true },
      counters: { n: 5, hurok: 2 },
      clues: ['jelszo'],
      clock: 1400,
    });
    const r = resetKeepingKnowledge(current, initial, {
      flags: ['tudom'],
      counters: ['hurok'],
      keepClues: true,
    });
    expect(r).toEqual(
      core({
        flags: { a: false, tudom: true },
        counters: { n: 0, hurok: 2 },
        clues: ['jelszo'],
        clock: 360,
      }),
    );
    expect(
      resetKeepingKnowledge(current, initial, { flags: [], counters: [], keepClues: false }).clues,
    ).toEqual([]);
  });
});

describe('deduction motor', () => {
  it('a minta érvényes, és a szigorú igazságosság hiányzó utat jelez', () => {
    expect(validateDeduction(def, { itemIds: [], hasClock: true }).errors).toEqual([]);
    const strict = validateDeduction(
      { ...def, fairness: 'strict' },
      { itemIds: [], hasClock: true },
    ).errors.map((e) => e.message);
    expect(strict.some((m) => m.includes('„hely" kérdéshez legalább két'))).toBe(true);
    const overlap = validateDeduction(
      {
        ...def,
        fairness: 'strict',
        board: {
          ...def.board,
          questions: def.board.questions.map((q) => ({
            ...q,
            support: [['s_ferj', 'c_ferj'], ['c_ferj']],
          })),
        },
      },
      { itemIds: [], hasClock: true },
    ).errors.map((e) => e.message);
    expect(overlap.some((m) => m.includes('nem diszjunkt'))).toBe(true);
  });

  it('a nap belépési pontja előreállítja az órát', () => {
    expect(run([]).core.clock).toBe(480);
    expect(run([], core({ clock: 600 })).core.clock).toBe(600);
  });

  it('kérdezés: időbe kerül, az állítások elhangzanak, a bizonyíték nyommá válik', () => {
    const r = run([{ type: 'ask', person: 'kertesz', topic: 'este' }]);
    expect(r.core.clock).toBe(480 + 15);
    expect(r.state.heard).toEqual(['k_aludt', 'k_kazan']);
    expect(r.core.clues).toEqual(['b_vallomas']);
    // Nincs több új állítás: a téma nem listázódik újra.
    const acts = deductionEngine.getActions(def, r.core, r.state, view);
    expect(acts.some((a) => a.type === 'ask' && a.topic === 'este')).toBe(false);
  });

  it('helyes szembesítés: rejtett állítás nyílik, és új téma lesz látható', () => {
    const r = run(
      [
        { type: 'ask', person: 'kertesz', topic: 'este' },
        { type: 'confront', statement: 'k_aludt', evidence: 'b_napl' },
      ],
      core({ clues: ['b_napl'] }),
    );
    expect(r.state.contradictions).toEqual(['c_kertesz']);
    expect(r.state.heard).toContain('k_bevallja');
    expect(texts(r.events)).toContain('— Akkor ki írt a naplóba?');
    const acts = deductionEngine.getActions(def, r.core, r.state, view);
    expect(acts).toContainEqual({ type: 'ask', person: 'kertesz', topic: 'kulcs' });
  });

  it('rossz szembesítés: idő és bizalom; nulla bizalomnál hallgat', () => {
    const c = core({ clues: ['b_napl', 'b_virag'] });
    const once = run(
      [
        { type: 'ask', person: 'ferj', topic: 'ejjel' },
        { type: 'confront', statement: 'f_aludt', evidence: 'b_virag' },
      ],
      c,
    );
    expect(once.core.clock).toBe(480 + 15 + 20);
    expect(once.state.trust.ferj).toBe(1);
    const twice = run(
      [
        { type: 'ask', person: 'ferj', topic: 'ejjel' },
        { type: 'confront', statement: 'f_aludt', evidence: 'b_virag' },
        { type: 'confront', statement: 'f_aludt', evidence: 'b_napl' },
      ],
      c,
    );
    expect(twice.state.sulkUntil.ferj).toBe(480 + 15 + 20 + 20 + 120);
    expect(deductionView(def, twice.core, twice.state).persons[1].available).toBe(false);
  });

  it('összevetés: következtetés-bizonyítékot ad; rossz pár csak időbe kerül', () => {
    const c = core({ clues: ['b_napl', 'b_iras', 'b_virag'] });
    const good = run([{ type: 'synthesize', a: 'b_iras', b: 'b_napl' }], c);
    expect(good.core.clues).toContain('b_kovetk');
    expect(good.state.syntheses).toEqual(['s_ferj']);
    const bad = run([{ type: 'synthesize', a: 'b_virag', b: 'b_napl' }], c);
    expect(bad.core.clues).not.toContain('b_kovetk');
    expect(bad.core.clock).toBe(490);
  });

  it('jelenlét: a kertész este 8 után nincs ott', () => {
    const r = run([{ type: 'ask', person: 'kertesz', topic: 'este' }], core({ clock: 20 * 60 }));
    expect(r.state.heard).toEqual([]);
    expect(texts(r.events)).toEqual(['A kertész hazament.']);
  });

  it('vádemelés: a verdikt a rejtett megoldás szerint', () => {
    const answer = (rendezo: string, hely: string): DeductionAction[] => [
      { type: 'setAnswer', question: 'rendezo', option: rendezo },
      { type: 'setAnswer', question: 'hely', option: hely },
      { type: 'accuse' },
    ];
    const good = run(answer('ferj', 'haloszoba'));
    expect(good.state.accused).toEqual({ correct: 2, verdict: 'igazsag' });
    expect(good.exit).toEqual({ kind: 'ending', endingId: 'jo' });
    expect(run(answer('kertesz', 'haloszoba')).exit).toEqual({ kind: 'ending', endingId: 'rossz' });
    expect(run(answer('ferj', 'uveghaz')).exit).toEqual({ kind: 'ending', endingId: 'kozepes' });
    expect(() => run([{ type: 'accuse' }])).toThrow(/minden kérdésre/);
  });

  it('súgó: időbe kerül, egyszer adható', () => {
    const r = run([{ type: 'hint' }]);
    expect(r.state.hintsUsed).toEqual(['h1']);
    expect(r.core.clock).toBe(480 + 30);
    expect(deductionView(def, r.core, r.state).canHint).toBe(false);
  });

  it('a megoldó-akciók listája a teljes megoldáshoz elvezet (állapot sorosítható)', () => {
    let { state, core: cur } = deductionEngine.enter(def, {
      core: core({ clues: ['b_napl', 'b_iras'] }),
      view,
      entry: 'nap1',
    });
    for (let i = 0; i < 20; i++) {
      const acts = deductionEngine
        .getActions(def, cur, state, view)
        .filter((a) => a.type !== 'hint' && a.type !== 'accuse' && a.type !== 'goTo');
      if (acts.length === 0) break;
      const r = deductionEngine.applyAction(def, cur, state, acts[0], createRng(1), view);
      state = deductionEngine.parseState(JSON.parse(JSON.stringify(r.state)), 1) as DeductionState;
      cur = r.core;
    }
    expect(state.contradictions.sort()).toEqual(['c_ferj', 'c_kertesz']);
    expect(state.heard).toContain('k_kulcs');
  });
});
