import { beforeEach, describe, expect, it } from 'vitest';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import { dispatchHostAction, startBook, type HostState } from '../../src/engine/host/host';
import { initialBookCore, loadBook } from '../../src/engine/host/loadBook';
import { resetEnginesForTest } from '../../src/engine/host/registry';
import { checkBook, readAnswers, readBookFiles } from '../../tools/lib/bookTools';

const DIR = 'adventures/_proba-ugy';

describe('próbaügy (nyomozás, fejlesztői könyv)', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  it('a validátor és a megoldó szerint rendben van', () => {
    const report = checkBook(readBookFiles(DIR), readAnswers(DIR));
    expect(report.problems).toEqual([]);
    expect(report.solver?.status).toBe('solvable');
    expect(report.solver?.endings).toEqual(expect.arrayContaining(['igazsag', 'vakvagany']));
  });

  it('teljes végigjátszás bizonyítékokkal az időkereten belül → Az igazság', () => {
    const loaded = loadBook(readBookFiles(DIR));
    let host: HostState = startBook(loaded.book, initialBookCore(loaded), 7);
    const step = (action: Record<string, unknown>) => {
      host = dispatchHostAction(loaded.book, host, {
        chapterId: host.game.book.chapterId,
        action: action as { type: string },
      }).host;
    };
    step({ type: 'choose', choiceId: 'korulnez' });
    step({ type: 'interact', objectId: 'naplo', verb: 'examine' });
    step({ type: 'move', exitId: 'fel' });
    step({ type: 'interact', objectId: 'vaza', verb: 'examine' });
    step({ type: 'move', exitId: 'le' });
    step({ type: 'move', exitId: 'hall' });
    expect(host.game.book.chapterId).toBe('nyomozas');
    step({ type: 'ask', person: 'kertesz', topic: 'este' });
    step({ type: 'confront', statement: 'k_aludt', evidence: 'b_naplo' });
    step({ type: 'synthesize', a: 'b_iras', b: 'b_vallomas' });
    step({ type: 'ask', person: 'ferj', topic: 'ejjel' });
    step({ type: 'confront', statement: 'f_aludt', evidence: 'b_kovetk' });
    step({ type: 'setAnswer', question: 'rendezo', option: 'ferj' });
    step({ type: 'setAnswer', question: 'hely', option: 'haloszoba' });
    expect(host.game.core.clock).toBeLessThan(1320);
    step({ type: 'accuse' });
    expect(host.game.book.endingId).toBe('igazsag');
  });

  it('a kiadó 3-as minimális motorverzióval adja ki, az answers.json nélkül', async () => {
    const { buildBookRelease } = await import('../../tools/lib/bookPublication');
    const { unzipSync } = await import('fflate');
    const { release, archive } = await buildBookRelease(DIR, 'proba-ugy');
    expect(release.minEngineVersion).toBe(3);
    const names = Object.keys(unzipSync(archive));
    expect(names).toContain('nyomozas.json');
    expect(names).not.toContain('answers.json');
  });
});
