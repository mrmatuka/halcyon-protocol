import { beforeEach, describe, expect, it } from 'vitest';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import { dispatchHostAction, type HostState } from '../../src/engine/host/host';
import { loadBook } from '../../src/engine/host/loadBook';
import { resetEnginesForTest } from '../../src/engine/host/registry';
import {
  readBookFiles,
  readWalkthrough,
  replayWalkthrough,
  type Walkthrough,
} from '../../tools/lib/bookTools';

const DIR = 'adventures/_feketeviz';
type Step = Walkthrough['steps'][number];

const base = () => readWalkthrough(DIR)!;
const isStep = (s: Step, type: string, key: string, value: string) =>
  s.type === type && (s as Record<string, unknown>)[key] === value;
/** A végigjátszás a megadott lépések nélkül, és más befejező választással. */
function variant(drop: Array<(s: Step) => boolean>, finalChoice: string): Walkthrough {
  const w = base();
  const steps = w.steps.filter((s) => !drop.some((d) => d(s)));
  steps[steps.length - 1] = { type: 'choose', choiceId: finalChoice };
  return { ending: '', steps };
}
const play = (w: Walkthrough) => replayWalkthrough(loadBook(readBookFiles(DIR)), w).host;
const chooseAt = (host: HostState) =>
  (host.game.book.chapters.epilogus?.state as { nodeId: string } | undefined)?.nodeId;

describe('Feketevíz', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  it('a könyv betöltése hibátlan', () => {
    expect(loadBook(readBookFiles(DIR)).errors).toEqual([]);
  });

  it('a megoldókulcs két hurokban eléri a legjobb befejezést, de alig marad idő', () => {
    const w = base();
    const host = play({ ...w, steps: w.steps.slice(0, -2) });
    // Az óra leállítása előtt: második hurok, a toronyban, 23:59 előtt legfeljebb fél órával.
    expect(host.game.core.counters.hurok).toBe(1);
    const clock = host.game.core.clock!;
    expect(clock).toBeLessThan(23 * 60 + 59 - 15);
    expect(clock).toBeGreaterThan(23 * 60);
    expect(play(w).game.book.endingId).toBe('hajnal');
  });

  it('az óra mellett maradva: Örök október (rejtett befejezés)', () => {
    expect(play(variant([], 'orok')).game.book.endingId).toBe('orok_oktober');
  });

  it('Arató elengedése nélkül csak erővel állítható le: Megtört ember', () => {
    const w = variant([(s) => isStep(s, 'talk', 'topic', 'rozika') && s.npc === 'arato'], 'erovel');
    expect(play(w).game.book.endingId).toBe('megtort');
  });

  it('Szendrey leleplezése nélkül: Csendes reggel', () => {
    const w = variant([(s) => isStep(s, 'talk', 'npc', 'szendrey')], 'csendes');
    expect(play(w).game.book.endingId).toBe('csendes');
  });

  it('zsilipnyitás nélkül, de kiürített várossal: Kiürített völgy', () => {
    const w = variant([(s) => isStep(s, 'talk', 'topic', 'parancs')], 'kiuritve');
    expect(play(w).game.book.endingId).toBe('kiuritett');
  });

  it('az első hurokban leállított óra: Az utolsó éjszaka', () => {
    const w = base();
    const i = w.steps.findIndex((s) => isStep(s, 'interact', 'objectId', 'oraszerkezet'));
    const host = play({
      ending: '',
      steps: [
        ...w.steps.slice(0, i + 1),
        { type: 'interact', objectId: 'oraszerkezet', verb: 'push' },
        { type: 'choose', choiceId: 'vege' },
      ],
    });
    expect(host.game.book.endingId).toBe('utolso_ejszaka');
  });

  it('húsz hurok után már csak a Reggel jár', () => {
    const w = base();
    const host0 = play({ ...w, steps: w.steps.slice(0, -2) });
    const late: HostState = {
      ...host0,
      game: {
        ...host0.game,
        core: { ...host0.game.core, counters: { ...host0.game.core.counters, hurok: 20 } },
      },
    };
    const loaded = loadBook(readBookFiles(DIR));
    let host = dispatchHostAction(loaded.book, late, {
      chapterId: 'varos',
      action: { type: 'interact', objectId: 'oraszerkezet', verb: 'push' },
    }).host;
    expect(chooseAt(host)).toBe('dontes');
    expect(() =>
      dispatchHostAction(loaded.book, host, {
        chapterId: 'epilogus',
        action: { type: 'choose', choiceId: 'hajnal' },
      }),
    ).toThrow();
    host = dispatchHostAction(loaded.book, host, {
      chapterId: 'epilogus',
      action: { type: 'choose', choiceId: 'reggel' },
    }).host;
    expect(host.game.book.endingId).toBe('reggel');
  });

  it('csapda: a pálinka nélkül Kovács 21:30 után részeg, nem nyitja a zsilipet', () => {
    const w = variant([(s) => isStep(s, 'interact', 'objectId', 'palack')], 'hajnal');
    const i = w.steps.findIndex((s) => isStep(s, 'talk', 'topic', 'parancs'));
    const host = play({ ...w, steps: w.steps.slice(0, i + 1) });
    expect(host.game.core.clock).toBeGreaterThan(21 * 60 + 30);
    expect(host.game.core.flags.zsilip_nyitva ?? false).toBe(false);
  });

  it('csapda: Hollósi nélkül Szendrey letartóztattat (négy óra a fogdában)', () => {
    const w = base();
    const steps = w.steps.filter((s) => !isStep(s, 'talk', 'npc', 'hollosi'));
    const i = steps.findIndex((s) => isStep(s, 'talk', 'npc', 'szendrey'));
    const before = play({ ending: '', steps: steps.slice(0, i) }).game.core.clock!;
    const after = play({ ending: '', steps: steps.slice(0, i + 1) }).game.core.clock!;
    expect(after - before).toBe(250);
  });

  it('csapda: délután már nem lehet táviratot feladni', () => {
    const w = base();
    const second = w.steps.findIndex((s) => isStep(s, 'input', 'puzzleId', 'hivokod'));
    expect(() =>
      play({
        ending: '',
        steps: [
          ...w.steps.slice(0, second),
          { type: 'waitUntil', time: 12 * 60 + 30 },
          { type: 'input', objectId: 'tavirogep', puzzleId: 'hivokod', value: '3618' },
        ],
      }),
    ).toThrow();
  });
});
