import { beforeEach, describe, expect, it } from 'vitest';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import { dispatchHostAction, startBook, type HostState } from '../../src/engine/host/host';
import { initialBookCore, loadBook } from '../../src/engine/host/loadBook';
import { resetEnginesForTest } from '../../src/engine/host/registry';
import type { EngineEvent } from '../../src/engine/host/types';
import { gameStateV2Schema } from '../../src/engine/state/gameStateV2';
import { townView, type TownState } from '../../src/engine/town/engine';
import type { TownDef } from '../../src/engine/town/schema';
import { checkBook, readAnswers, readBookFiles } from '../../tools/lib/bookTools';

const DIR = 'adventures/_proba-varos';

function game() {
  const loaded = loadBook(readBookFiles(DIR));
  let host: HostState = startBook(loaded.book, initialBookCore(loaded), 5);
  const events: EngineEvent[] = [];
  const step = (action: Record<string, unknown>) => {
    const r = dispatchHostAction(loaded.book, host, {
      chapterId: host.game.book.chapterId,
      action: action as { type: string },
    });
    host = r.host;
    events.push(...r.events);
    return r.events;
  };
  const town = () => host.game.book.chapters.varos?.state as TownState;
  const view = () =>
    townView(loaded.book.chapters.varos.def as TownDef, host.game.core, town(), loaded.book.view);
  return { loaded, step, get: () => host, town, view, events };
}

describe('Időhurok: town motor és loop modul', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  it('a próbaváros érvényes és megoldható', () => {
    const report = checkBook(readBookFiles(DIR), readAnswers(DIR));
    expect(report.loaded.errors).toEqual([]);
    expect(report.solver?.status).toBe('solvable');
  });

  it('menetrend: a gátőr délelőtt a téren, délután a gáton; a megfigyelés naplóba kerül', () => {
    const g = game();
    g.step({ type: 'choose', choiceId: 'ki' });
    expect(g.view().people).toEqual([]);
    g.step({ type: 'move', exitId: 'terre' });
    expect(g.get().game.core.clock).toBe(6 * 60 + 20);
    expect(g.view().people.map((p) => p.id)).toEqual(['gator']);
    expect(g.view().schedule).toEqual([
      expect.objectContaining({ npc: 'gator', location: 'ter', from: 360, to: 840 }),
    ]);
    // Délután a téren már nincs ott.
    for (let i = 0; i < 8; i++) g.step({ type: 'wait', minutes: 60 });
    expect(g.view().people).toEqual([]);
  });

  it('a hurok: 23:59-kor a világ újraindul, csak a tudás marad; a második hurokban megoldható', () => {
    const g = game();
    g.step({ type: 'choose', choiceId: 'ki' });
    g.step({ type: 'move', exitId: 'terre' });
    g.step({ type: 'talk', npc: 'gator', topic: 'kod' });
    expect(g.get().game.core.clues).toContain('n_kod');
    // Egész nap vár: 23:59-kor hurok.
    let reset: EngineEvent | undefined;
    for (let i = 0; i < 20 && !reset; i++)
      reset = g.step({ type: 'wait', minutes: 60 }).find((e) => e.type === 'loopReset');
    expect(reset).toEqual({ type: 'loopReset', count: 1 });
    const core = g.get().game.core;
    expect(core.clock).toBe(360);
    expect(core.counters.hurok).toBe(1);
    expect(core.flags.tudja_kodot).toBe(true);
    expect(core.clues).toContain('n_kod');
    expect(g.town().explore?.locationId).toBe('allomas');
    // A napló és a megfigyelt menetrend megmaradt; az elhangzott állítások hurkonként újraindulnak.
    expect(g.town().known).toContain('g_kod');
    expect(g.town().heard).toEqual([]);
    expect(g.view().notes.map((n) => n.id)).toEqual(['n_kod']);
    expect(g.events.some((e) => e.type === 'message' && e.text.hu === 'Delet harangoznak.')).toBe(
      true,
    );
    // Mentés: a hurok kezdőmagja a v2 mentés része.
    expect(
      gameStateV2Schema.parse(JSON.parse(JSON.stringify(g.get().game))).loop?.origin.clock,
    ).toBe(360);
    // Második hurok: új téma, és a kód ismeretében egyenesen a gátra.
    g.step({ type: 'move', exitId: 'terre' });
    g.step({ type: 'talk', npc: 'gator', topic: 'hurok' });
    g.step({ type: 'move', exitId: 'gatra' });
    g.step({ type: 'input', objectId: 'zsilip', puzzleId: 'zsilip_kod', value: '427' });
    expect(g.get().game.book.endingId).toBe('megmentve');
  });

  it('halál a hurokban: nem befejezés, hanem újraindulás', () => {
    const g = game();
    g.step({ type: 'choose', choiceId: 'ki' });
    const host = g.get();
    const dying: HostState = {
      ...host,
      game: {
        ...host.game,
        core: { ...host.game.core, stats: { ...host.game.core.stats!, eletero: 0 } },
      },
    };
    const r = dispatchHostAction(g.loaded.book, dying, {
      chapterId: 'varos',
      action: { type: 'wait', minutes: 15 },
    });
    expect(r.events).toContainEqual({ type: 'loopReset', count: 1 });
    expect(r.host.game.book.endingId).toBeNull();
    expect(r.host.game.core.stats?.eletero).toBe(5);
  });
});
