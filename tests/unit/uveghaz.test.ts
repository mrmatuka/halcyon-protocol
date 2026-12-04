import { beforeEach, describe, expect, it } from 'vitest';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import { dispatchHostAction, startBook, type HostState } from '../../src/engine/host/host';
import { initialBookCore, loadBook } from '../../src/engine/host/loadBook';
import { resetEnginesForTest } from '../../src/engine/host/registry';
import { readBookFiles } from '../../tools/lib/bookTools';

const DIR = 'adventures/_uveghaz';
type A = Record<string, unknown> & { type: string };

/** A villa útvonalai: honnan hová melyik kijárat. */
const ROUTE: Record<string, Record<string, string>> = {
  uveghaz: { kazanhaz: 'u_kazan', folyoso: 'u_haz' },
  kazanhaz: { uveghaz: 'k_uveg', kert: 'k_kert' },
  kert: { kazanhaz: 'kert_k' },
  folyoso: {
    uveghaz: 'f_uveg',
    haloszoba: 'f_halo',
    dolgozoszoba: 'f_dolg',
    konyvtar: 'f_konyv',
    muterem: 'f_mut',
    vendegszarny: 'f_vend',
    konyha: 'f_konyha',
  },
  haloszoba: { folyoso: 'h_f' },
  dolgozoszoba: { folyoso: 'd_f' },
  konyvtar: { folyoso: 'kv_f' },
  muterem: { folyoso: 'm_f' },
  vendegszarny: { folyoso: 'v_f' },
  konyha: { folyoso: 'ko_f' },
};

function play(heroId: string, script: Array<A | string>) {
  const loaded = loadBook(readBookFiles(DIR));
  let host: HostState = startBook(loaded.book, initialBookCore(loaded, heroId), 11);
  const nights: string[] = [];
  const dispatch = (action: A) => {
    host = dispatchHostAction(loaded.book, host, {
      chapterId: host.game.book.chapterId,
      action,
    }).host;
    // Éjszakai közjáték: végigkattintjuk (az első éjjel követjük Feketét).
    while (host.game.book.chapterId === 'ejszaka' && host.game.book.endingId === null) {
      const node = (host.game.book.chapters.ejszaka.state as { nodeId: string }).nodeId;
      nights.push(node);
      const choice = {
        elso_ejszaka: 'kovet',
        kovetes: 'tovabb',
        reggel2: 'nap2',
        masodik_ejszaka: 'harmadik_reggel',
        reggel3: 'nap3',
        utolso_ejszaka: 'tabla',
      }[node]!;
      host = dispatchHostAction(loaded.book, host, {
        chapterId: 'ejszaka',
        action: { type: 'choose', choiceId: choice },
      }).host;
    }
  };
  const where = () =>
    (host.game.book.chapters.villa?.state as { locationId: string } | undefined)?.locationId;
  for (const step of script) {
    if (typeof step === 'string') {
      // „hely”: a villában odasétál (a folyosón át).
      if (host.game.book.chapterId !== 'villa') dispatch({ type: 'goTo', location: 'villa' });
      while (where() !== step) {
        const here = where()!;
        const next =
          ROUTE[here][step] ?? ROUTE[here].folyoso ?? ROUTE[here].uveghaz ?? ROUTE[here].kazanhaz;
        dispatch({ type: 'move', exitId: next });
      }
    } else dispatch(step);
  }
  return { host, nights };
}

const look = (objectId: string): A => ({ type: 'interact', objectId, verb: 'examine' });
const hall: A = { type: 'move', exitId: 'hallba' };
const ask = (person: string, topic: string): A => ({ type: 'ask', person, topic });
const confront = (statement: string, evidence: string): A => ({
  type: 'confront',
  statement,
  evidence,
});
const syn = (a: string, b: string): A => ({ type: 'synthesize', a, b });

const SOLUTION = {
  tettes: 'fekete',
  modszer: 'digitalis',
  hely: 'haloszoba',
  ido: 'este',
  indok: 'kornel',
  rendezo: 'gaspar',
  rendezes_oka: 'kotveny',
  orchidea: 'borbely',
};

/** Hatékony, teljes megoldás (a megoldókulcs). */
const WALKTHROUGH: Array<A | string> = [
  { type: 'choose', choiceId: 'be' },
  { type: 'choose', choiceId: 'figyel' },
  { type: 'choose', choiceId: 'alszik' },
  { type: 'choose', choiceId: 'nekilat' },
  look('holttest'),
  look('ajtozar'),
  look('ures_polc'),
  look('gyuszuviragok'),
  'kazanhaz',
  look('kazan'),
  look('kazannaplo'),
  look('hatso_ajto'),
  'kert',
  look('ho_nyomok'),
  'kazanhaz',
  'uveghaz',
  'folyoso',
  'haloszoba',
  look('mimozas_vaza'),
  look('ejjeliszekreny'),
  look('agy'),
  look('szonyeg'),
  'folyoso',
  'dolgozoszoba',
  look('iroasztal'),
  look('papucs'),
  { type: 'interact', objectId: 'eskuvoi_foto', verb: 'push' },
  look('pancelszekreny'),
  'folyoso',
  'konyvtar',
  { type: 'input', objectId: 'uvegszekreny', puzzleId: 'szekreny_kod', value: '1112' },
  { type: 'interact', objectId: 'uvegszekreny', verb: 'examine' },
  look('herbarium'),
  'folyoso',
  'vendegszarny',
  look('borbely_cipo'),
  look('orvosi_taska'),
  look('receptkonyv'),
  'folyoso',
  'konyha',
  look('teas_talca'),
  hall,
  // Kihallgatások és összevetések
  ask('hanna', 'tea'),
  ask('hanna', 'lenke'),
  ask('hanna', 'tea'),
  ask('hanna', 'hajnal'),
  syn('e_hanna_tea', 'e_hanna_fekete'),
  syn('e_kazannaplo', 'e_gaspar_iras'),
  syn('e_kontos_por', 'e_mimoza'),
  syn('e_cseppek', 'e_herbarium'),
  syn('e_gyuszu_vagas', 'e_mozsar'),
  syn('e_kotveny', 'e_csod'),
  syn('e_tozeg_cipo', 'e_ures_polc'),
  ask('borbely', 'orchidea'),
  confront('b_ejjel', 'k_borbely_ut'),
  ask('gaspar', 'ejszaka'),
  confront('g_aludt', 'k_gaspar_naplo'),
  ask('gaspar', 'kotveny'),
  confront('g_kotveny_nem', 'k_kotveny_ok'),
  ask('fekete', 'este'),
  confront('f_aludt', 'e_hanna_fekete'),
  ask('fekete', 'cseppek'),
  confront('f_cseppek', 'k_digitalis'),
  ask('fekete', 'kornel'),
  confront('f_kornel', 'e_boncolas'),
  'vendegszarny',
  { type: 'interact', objectId: 'borond', verb: 'open' },
  hall,
  { type: 'accuse', answers: SOLUTION },
];

describe('Az üvegház', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  it('a könyv betöltése hibátlan (hivatkozások, szigorú igazságosság)', () => {
    expect(loadBook(readBookFiles(DIR)).errors).toEqual([]);
  });

  it.each(['vera', 'bence'])('a teljes megoldás (%s) az időkereten belül', (heroId) => {
    const { host } = play(heroId, WALKTHROUGH.slice(0, -1));
    const clock = host.game.core.clock!;
    expect(host.game.core.clues).toEqual(
      expect.arrayContaining(['e_orchidea', 'k_fekete_keszitette', 'k_kotveny_ok']),
    );
    // Az optimális (mindent tudó) út a 2. nap délutánján végez: a 3 napból kevés marad tévútra.
    expect(clock).toBeGreaterThan(1440 + 12 * 60);
    expect(clock).toBeLessThan(2 * 1440 + 8 * 60);
  });

  it('a teljes megoldás vádemelése → Az igazság (8/8)', () => {
    const { host } = play('vera', WALKTHROUGH);
    expect(host.game.book.endingId).toBe('igazsag');
    expect((host.game.book.chapters.nyomozas.state as { accused: unknown }).accused).toEqual({
      correct: 8,
      verdict: 'igazsag',
    });
  });

  it.each([
    [{ ...SOLUTION, orchidea: 'marosi', rendezes_oka: 'elterel' }, 'felig'],
    [
      {
        ...SOLUTION,
        orchidea: 'marosi',
        rendezes_oka: 'elterel',
        rendezo: 'fekete',
        hely: 'uveghaz',
      },
      'gyanu',
    ],
    [{ ...SOLUTION, tettes: 'gaspar' }, 'kenyelmes'],
    [{ ...SOLUTION, tettes: 'senki', modszer: 'sziv' }, 'termeszetes'],
    [{ ...SOLUTION, tettes: 'lenke' }, 'vakvagany'],
  ])('hiányos vagy rossz tábla %o → %s', (answers, ending) => {
    const { host } = play('vera', [...WALKTHROUGH.slice(0, -1), { type: 'accuse', answers }]);
    expect(host.game.book.endingId).toBe(ending);
  });
});

describe('Az üvegház – elveszíthető bizonyítékok és időpontok', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  const loaded = () => loadBook(readBookFiles(DIR));
  function begin(heroId: string) {
    const l = loaded();
    let host: HostState = startBook(l.book, initialBookCore(l, heroId), 3);
    for (const choiceId of ['be', 'figyel', 'alszik', 'nekilat'])
      host = dispatchHostAction(l.book, host, {
        chapterId: host.game.book.chapterId,
        action: { type: 'choose', choiceId },
      }).host;
    const step = (action: A) => {
      const r = dispatchHostAction(l.book, host, {
        chapterId: host.game.book.chapterId,
        action,
      });
      host = r.host;
      return r.events;
    };
    /** Csak teszthez: az óra és flagek közvetlen átállítása (a határidők a következő lépésnél futnak le). */
    const skip = (clock: number, flags: Record<string, boolean> = {}, clues: string[] = []) => {
      host = {
        ...host,
        game: {
          ...host.game,
          core: {
            ...host.game.core,
            clock,
            flags: { ...host.game.core.flags, ...flags },
            clues: [...host.game.core.clues, ...clues],
          },
        },
      };
    };
    return { step, skip, get: () => host };
  }

  it('a hónyomok délig vizsgálhatók; utána csak a latyak marad', () => {
    const g = begin('vera');
    g.skip(13 * 60, { ho_elolvadt: true });
    g.step({ type: 'move', exitId: 'u_kazan' });
    g.step({ type: 'move', exitId: 'k_kert' });
    g.step(look('ho_nyomok'));
    expect(g.get().game.core.clues).not.toContain('e_vonszolas_nyom');
  });

  it('Bence előtt Hanna szembesítés nélkül is odaadja a levelet; Verának szembesítés kell', () => {
    const b = begin('bence');
    b.step(hall);
    b.step(ask('hanna', 'level'));
    expect(b.get().game.core.clues).toContain('e_level');
    const v = begin('vera');
    v.step(hall);
    v.step(ask('hanna', 'level'));
    expect(v.get().game.core.clues).not.toContain('e_level');
  });

  it('ha a levél elégett: Hanna nem adja oda, de a kandallóban ott a hamu', () => {
    const g = begin('vera');
    g.step(hall);
    g.step(ask('hanna', 'level'));
    g.skip(1440 + 20 * 60, { level_elegett: true }, ['e_festmeny']);
    g.step(confront('h_level_nem', 'e_festmeny'));
    expect(g.get().game.core.clues).not.toContain('e_level');
    const said = (g.get().game.book.chapters.nyomozas.state as { heard: string[] }).heard;
    expect(said).toContain('h_level_elegett');
    g.step({ type: 'goTo', location: 'villa' });
    g.step({ type: 'move', exitId: 'u_haz' });
    g.step({ type: 'move', exitId: 'f_konyha' });
    g.step(look('kandallo'));
    expect(g.get().game.core.clues).toContain('e_hamu');
  });

  it('Borbély a harmadik nap kettőkor elmegy, ha nem tartod fel; a bőröndje is vele megy', () => {
    const g = begin('vera');
    g.skip(2 * 1440 + 15 * 60, { borbely_elment: true });
    g.step(hall);
    const events = g.step(ask('borbely', 'orchidea'));
    expect(events).toContainEqual({
      type: 'message',
      text: expect.objectContaining({ hu: expect.stringContaining('falu felé') }),
    });
    g.step({ type: 'goTo', location: 'villa' });
    g.step({ type: 'move', exitId: 'u_haz' });
    g.step({ type: 'move', exitId: 'f_vend' });
    expect(() => g.step(look('borond'))).toThrow();
  });

  it('a harmadik nap végén az ügytáblához kerülsz: már senki nem beszélhető, de vádat emelhetsz', () => {
    const g = begin('vera');
    g.skip(2 * 1440 + 21 * 60 + 50);
    g.step(look('holttest'));
    expect(g.get().game.book.chapterId).toBe('ejszaka');
    g.step({ type: 'choose', choiceId: 'tabla' });
    expect(g.get().game.book.chapterId).toBe('nyomozas');
    expect(() => g.step({ type: 'goTo', location: 'villa' })).toThrow();
    const events = g.step(ask('hanna', 'tea'));
    expect(events.some((e) => e.type === 'message')).toBe(true);
    expect(g.get().game.core.clues).not.toContain('e_hanna_tea');
    g.step({ type: 'accuse', answers: SOLUTION });
    expect(g.get().game.book.endingId).toBe('igazsag');
  });
});
