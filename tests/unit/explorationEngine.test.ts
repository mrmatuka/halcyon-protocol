import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/engine/core/rng';
import {
  explorationEngine,
  type ExplorationAction,
  type ExplorationState,
} from '../../src/engine/explore/engine';
import { normalizeAnswer, puzzleHash } from '../../src/engine/explore/puzzle';
import { explorationSchema, type ExplorationDef } from '../../src/engine/explore/schema';
import type { CoreState } from '../../src/engine/state/gameStateV2';

const SALT = '0123456789abcdef0123456789abcdef';
const hash = (answer: string) => puzzleHash(SALT, answer);
const L = (hu: string) => ({ hu });

const def: ExplorationDef = explorationSchema.parse({
  start: 'szoba',
  locations: [
    {
      id: 'szoba',
      title: L('Szoba'),
      image: 'images/szoba.jpg',
      map: { x: 20, y: 20 },
      exits: [
        {
          id: 'ajto_kamra',
          label: L('Kamraajtó'),
          to: 'kamra',
          area: { type: 'rect', x: 70, y: 20, w: 12, h: 50 },
          visible: { type: 'objectState', object: 'polc', state: 'elhuzva' },
          enabled: { type: 'hasItem', itemId: 'lampa_mukodo' },
          lockedText: L('Túl sötét van.'),
          cost: { minutes: 3 },
        },
        {
          id: 'ajto_ki',
          label: L('Ki'),
          to: 'szoba',
          area: { type: 'rect', x: 0, y: 0, w: 10, h: 10 },
          effects: [{ type: 'goToChapter', chapterId: 'vege' }],
        },
      ],
      hotspots: [
        { id: 'hs_polc', object: 'polc', area: { type: 'rect', x: 10, y: 10, w: 20, h: 40 } },
        { id: 'hs_fiok', object: 'fiok', area: { type: 'rect', x: 40, y: 60, w: 20, h: 20 } },
        { id: 'hs_szef', object: 'szef', area: { type: 'rect', x: 60, y: 60, w: 20, h: 20 } },
        {
          id: 'hs_lampa',
          object: 'lampa',
          area: { type: 'rect', x: 5, y: 60, w: 10, h: 10 },
          visible: { type: 'not', condition: { type: 'hasItem', itemId: 'lampa' } },
        },
      ],
    },
    {
      id: 'kamra',
      title: L('Kamra'),
      image: 'images/kamra.jpg',
      map: { x: 60, y: 60 },
      exits: [
        {
          id: 'vissza',
          label: L('Vissza'),
          to: 'szoba',
          area: { type: 'rect', x: 0, y: 0, w: 10, h: 10 },
        },
      ],
      hotspots: [],
    },
  ],
  objects: [
    {
      id: 'polc',
      name: L('Polc'),
      initial: 'allo',
      states: [
        { id: 'allo', text: L('Nehéz polc.') },
        { id: 'elhuzva', text: L('Elhúzott polc.') },
      ],
      interactions: [
        { id: 'huz', verb: 'push', state: 'allo', text: L('Elhúzod.'), setState: 'elhuzva' },
      ],
    },
    {
      id: 'fiok',
      name: L('Fiók'),
      initial: 'zarva',
      states: [
        { id: 'zarva', text: L('Zárt fiók.') },
        { id: 'nyitva', text: L('Nyitott fiók.') },
        { id: 'ures', text: L('Üres fiók.') },
      ],
      interactions: [
        {
          id: 'kulcs',
          verb: 'use',
          item: 'rezkulcs',
          state: 'zarva',
          text: L('Kinyílik.'),
          setState: 'nyitva',
          effects: [{ type: 'removeItem', itemId: 'rezkulcs' }],
        },
        {
          id: 'elem',
          verb: 'take',
          state: 'nyitva',
          once: true,
          text: L('Kiveszed az elemet.'),
          setState: 'ures',
          effects: [
            { type: 'addItem', itemId: 'elem' },
            { type: 'addClue', clueId: 'elem_nyom' },
          ],
          cost: { minutes: 2 },
        },
      ],
    },
    {
      id: 'szef',
      name: L('Széf'),
      initial: 'zarva',
      states: [
        { id: 'zarva', text: L('Zárt széf.') },
        { id: 'nyitva', text: L('Nyitott széf.') },
      ],
      interactions: [
        { id: 'kod', verb: 'input', puzzle: 'kod', state: 'zarva' },
        {
          id: 'rug',
          verb: 'push',
          state: 'zarva',
          check: { stat: 'kitartas' },
          success: { text: L('Megmozdul.') },
          failure: {
            text: L('Nem mozdul.'),
            effects: [{ type: 'changeStat', stat: 'eletero', delta: -1 }],
          },
        },
      ],
    },
    {
      id: 'lampa',
      name: L('Lámpa'),
      initial: 'a',
      states: [{ id: 'a', text: L('Lámpa.') }],
      interactions: [
        {
          id: 'vesz',
          verb: 'take',
          text: L('Felveszed.'),
          effects: [{ type: 'addItem', itemId: 'lampa' }],
        },
      ],
    },
  ],
  combinations: [
    { id: 'lampa_elem', a: 'lampa', b: 'elem', gives: ['lampa_mukodo'], text: L('Világít.') },
  ],
  puzzles: [
    {
      id: 'kod',
      kind: 'digits',
      length: 4,
      prompt: L('Kód?'),
      salt: SALT,
      hashes: [hash('0412')],
      hints: [L('Első súgó.'), L('Második súgó.')],
      hintCost: { minutes: 2 },
      onSolve: {
        text: L('Kattan.'),
        setState: 'nyitva',
        effects: [{ type: 'addClue', clueId: 'kod_megvan' }],
      },
      onFail: { text: L('Nem enged.'), effects: [{ type: 'advanceClock', minutes: 5 }] },
    },
  ],
});

const view = { heroes: [], items: [] };
const core = (extra: Partial<CoreState> = {}): CoreState => ({
  items: [],
  flags: {},
  counters: {},
  clues: [],
  clock: 0,
  ...extra,
});
const start = (c: CoreState = core()) => explorationEngine.enter(def, { core: c, view });

function run(actions: ExplorationAction[], c = core()) {
  let { state, core: cur } = start(c);
  let rng = createRng(1);
  const events: unknown[] = [];
  for (const a of actions) {
    const r = explorationEngine.applyAction(def, cur, state, a, rng, view);
    state = r.state;
    cur = r.core;
    rng = r.rng;
    events.push(...r.events);
  }
  return { state, core: cur, events };
}

const kinds = (acts: ExplorationAction[]) =>
  acts.map(
    (a) =>
      `${a.type}:${'objectId' in a ? a.objectId : ''}${'verb' in a ? '.' + a.verb : ''}${'exitId' in a ? a.exitId : ''}`,
  );

describe('exploration: belépés és állapot', () => {
  it('alapból a start helyszín, entry-vel a megadott; mentettből folytatódik; JSON-szerializálható', () => {
    const { state } = start();
    expect(state).toMatchObject({ locationId: 'szoba', visited: ['szoba'], objectStates: {} });
    expect(
      explorationEngine.enter(def, { core: core(), view, entry: 'kamra' }).state.locationId,
    ).toBe('kamra');
    const moved = { ...state, objectStates: { polc: 'elhuzva' } };
    expect(explorationEngine.enter(def, { core: core(), view }, moved).state.objectStates).toEqual({
      polc: 'elhuzva',
    });
    expect(explorationEngine.parseState(JSON.parse(JSON.stringify(state)), 1)).toEqual(state);
    expect(() => explorationEngine.enter(def, { core: core(), view, entry: 'nincs' })).toThrow(
      /Ismeretlen helyszín/,
    );
  });
});

describe('exploration: kijáratok', () => {
  it('a rejtett kijárat nem létezik, amíg a feltétele nem teljesül', () => {
    const { state, core: c } = start();
    expect(kinds(explorationEngine.getActions(def, c, state, view))).not.toContain(
      'move:ajto_kamra',
    );
    expect(() =>
      explorationEngine.applyAction(def, c, state, { type: 'move', exitId: 'ajto_kamra' }, 1, view),
    ).toThrow(/nem érhető el/);
  });

  it('a látható, de zárt kijárat szöveget ad, és nem módosít állapotot', () => {
    const { state, core: c } = run([{ type: 'interact', objectId: 'polc', verb: 'push' }]);
    const locked = explorationEngine
      .getActions(def, c, state, view)
      .find((a) => a.type === 'move' && a.exitId === 'ajto_kamra');
    expect(locked).toMatchObject({ locked: true, lockedText: { hu: 'Túl sötét van.' } });
    const r = explorationEngine.applyAction(
      def,
      c,
      state,
      { type: 'move', exitId: 'ajto_kamra' },
      1,
      view,
    );
    expect(r.state).toEqual(state);
    expect(r.core).toEqual(c);
    expect(r.events).toEqual([{ type: 'message', text: { hu: 'Túl sötét van.' } }]);
  });

  it('a feloldott kijárat átvisz, látogatottnak jelöl és óraköltséget számol', () => {
    const r = run(
      [
        { type: 'interact', objectId: 'polc', verb: 'push' },
        { type: 'move', exitId: 'ajto_kamra' },
      ],
      core({ items: ['lampa_mukodo'] }),
    );
    expect(r.state.locationId).toBe('kamra');
    expect(r.state.visited).toEqual(['kamra', 'szoba']);
    expect(r.core.clock).toBe(3);
  });

  it('a goToChapter hatású kijárat fejezetváltást kér, a helyszín nem változik', () => {
    const { state, core: c } = start();
    const r = explorationEngine.applyAction(
      def,
      c,
      state,
      { type: 'move', exitId: 'ajto_ki' },
      1,
      view,
    );
    expect(r.exit).toEqual({ kind: 'goToChapter', chapterId: 'vege' });
    expect(r.state.locationId).toBe('szoba');
  });
});

describe('exploration: objektumok és interakciók', () => {
  it('az ige-menü csak a most végrehajtható igéket mutatja (examine mindig)', () => {
    const { state, core: c } = start();
    const acts = kinds(explorationEngine.getActions(def, c, state, view));
    expect(acts).toContain('interact:polc.examine');
    expect(acts).toContain('interact:polc.push');
    expect(acts).toContain('interact:fiok.examine');
    expect(acts).not.toContain('interact:fiok.take');
  });

  it('examine az állapot szövegét adja; rossz tárgy és ismeretlen ige alapértelmezett válasz / hiba', () => {
    const { state, core: c } = start(core({ items: ['kavics'] }));
    const ex = explorationEngine.applyAction(
      def,
      c,
      state,
      { type: 'interact', objectId: 'fiok', verb: 'examine' },
      1,
      view,
    );
    expect(ex.events).toEqual([{ type: 'message', text: { hu: 'Zárt fiók.' } }]);
    const wrong = explorationEngine.applyAction(
      def,
      c,
      state,
      { type: 'interact', objectId: 'fiok', verb: 'use', itemId: 'kavics' },
      1,
      view,
    );
    expect(wrong.events[0]).toMatchObject({ type: 'message', text: { hu: 'Ez így nem működik.' } });
    expect(wrong.state).toEqual(state);
    expect(() =>
      explorationEngine.applyAction(
        def,
        c,
        state,
        { type: 'interact', objectId: 'fiok', verb: 'take' },
        1,
        view,
      ),
    ).toThrow(/most nem végezhető/);
    expect(() =>
      explorationEngine.applyAction(
        def,
        c,
        state,
        { type: 'interact', objectId: 'nincs', verb: 'examine' },
        1,
        view,
      ),
    ).toThrow();
  });

  it('use → állapotváltás és hatás; take → tárgy, nyom, események; once csak egyszer', () => {
    const r = run(
      [
        { type: 'interact', objectId: 'fiok', verb: 'use', itemId: 'rezkulcs' },
        { type: 'interact', objectId: 'fiok', verb: 'take' },
      ],
      core({ items: ['rezkulcs'] }),
    );
    expect(r.state.objectStates).toEqual({ fiok: 'ures' });
    expect(r.core.items).toEqual(['elem']);
    expect(r.core.clues).toEqual(['elem_nyom']);
    expect(r.core.clock).toBe(2);
    expect(r.state.used).toEqual(['fiok.elem']);
    expect(r.events).toContainEqual({ type: 'itemLost', itemId: 'rezkulcs' });
    expect(r.events).toContainEqual({ type: 'itemGained', itemId: 'elem' });
    expect(r.events).toContainEqual({ type: 'clueGained', clueId: 'elem_nyom' });
  });

  it('a feltételes (visible) hotspot eltűnik, ha a feltétele megszűnik', () => {
    const r = run([{ type: 'interact', objectId: 'lampa', verb: 'take' }]);
    expect(kinds(explorationEngine.getActions(def, r.core, r.state, view))).not.toContain(
      'interact:lampa.take',
    );
  });

  it('próbás interakció: a kimenet a dobástól függ, az rng haladékon belül determinisztikus', () => {
    const hero = {
      id: 'dora',
      name: 'D',
      role: '',
      description: '',
      stats: { eletero: 8, kitartas: 7 },
      card: {
        id: 'c',
        name: 'C',
        description: '',
        options: [{ type: 'heal' as const, amount: 1 }],
      },
    };
    const v = { heroes: [hero], items: [] };
    const c = core({
      heroId: 'dora',
      stats: { eletero: 8, kitartas: 7 },
      maxHp: 8,
      cardUsed: false,
    });
    const { state } = explorationEngine.enter(def, { core: c, view: v });
    const a = explorationEngine.applyAction(
      def,
      c,
      state,
      { type: 'interact', objectId: 'szef', verb: 'push' },
      createRng(9),
      v,
    );
    const b = explorationEngine.applyAction(
      def,
      c,
      state,
      { type: 'interact', objectId: 'szef', verb: 'push' },
      createRng(9),
      v,
    );
    expect(a).toEqual(b);
    expect(a.events.some((e) => e.type === 'check')).toBe(true);
    expect(a.rng).not.toBe(createRng(9));
  });
});

describe('exploration: kombináció', () => {
  it('kommutatív, elfogyasztja az összetevőket és adja az újat', () => {
    for (const [a, b] of [
      ['lampa', 'elem'],
      ['elem', 'lampa'],
    ] as const) {
      const r = run([{ type: 'combine', a, b }], core({ items: ['lampa', 'elem'] }));
      expect(r.core.items).toEqual(['lampa_mukodo']);
      expect(r.events).toContainEqual({ type: 'message', text: { hu: 'Világít.' } });
    }
  });

  it('nem létező kombinációra szöveg, változatlan állapot, nincs időköltség', () => {
    const r = run(
      [{ type: 'combine', a: 'lampa', b: 'kavics' }],
      core({ items: ['lampa', 'kavics'] }),
    );
    expect(r.core.items).toEqual(['lampa', 'kavics']);
    expect(r.core.clock).toBe(0);
    expect(r.events).toEqual([
      { type: 'message', text: { hu: 'Ezek nem illenek össze.', en: "These don't fit together." } },
    ]);
  });

  it('a getActions csak az érvényes kombinációt sorolja fel', () => {
    const { state, core: c } = start(core({ items: ['lampa', 'elem', 'kavics'] }));
    const combos = explorationEngine
      .getActions(def, c, state, view)
      .filter((a) => a.type === 'combine');
    expect(combos).toEqual([{ type: 'combine', a: 'lampa', b: 'elem' }]);
  });
});

describe('exploration: feladvány', () => {
  const input = (value: string): ExplorationAction => ({
    type: 'input',
    objectId: 'szef',
    puzzleId: 'kod',
    value,
  });

  it('helyes bevitel: megoldja, állapotot vált, hatást ad; utána nem listázott', () => {
    const r = run([input('0412')]);
    expect(r.state.objectStates).toEqual({ szef: 'nyitva' });
    expect(r.state.puzzles.kod).toEqual({ attempts: 1, hints: 0, solved: true });
    expect(r.core.clues).toEqual(['kod_megvan']);
    expect(r.events).toContainEqual({ type: 'puzzleAttempt', puzzleId: 'kod', correct: true });
    expect(kinds(explorationEngine.getActions(def, r.core, r.state, view))).not.toContain(
      'input:szef.',
    );
  });

  it('hibás bevitel: számláló nő, onFail hatás (óra) lefut, nincs zárolás', () => {
    const r = run([input('1111'), input('2222'), input('0412')]);
    expect(r.state.puzzles.kod).toEqual({ attempts: 3, hints: 0, solved: true });
    expect(r.core.clock).toBe(10);
  });

  it('a normalizálás: számjegyen kívüli karakterek elmaradnak; hibás hosszra hamis', () => {
    expect(run([input('04-12')]).state.puzzles.kod.solved).toBe(true);
    expect(run([input('041')]).state.puzzles.kod.solved).toBe(false);
  });

  it('súgólétra: egyesével jön, költséggel, a végén elfogy', () => {
    const r = run([
      { type: 'hint', puzzleId: 'kod' },
      { type: 'hint', puzzleId: 'kod' },
    ]);
    expect(r.state.puzzles.kod.hints).toBe(2);
    expect(r.core.clock).toBe(4);
    expect(r.events.filter((e) => (e as { type: string }).type === 'message')).toEqual([
      { type: 'message', text: { hu: 'Első súgó.' } },
      { type: 'message', text: { hu: 'Második súgó.' } },
    ]);
    expect(() =>
      run([
        { type: 'hint', puzzleId: 'kod' },
        { type: 'hint', puzzleId: 'kod' },
        { type: 'hint', puzzleId: 'kod' },
      ]),
    ).toThrow(/nem kérhető/);
  });

  it('a megoldás a tartalomban nem olvasható: csak lenyomat van', () => {
    expect(JSON.stringify(def)).not.toContain('0412');
  });
});

describe('puzzle normalizálás', () => {
  it('text: ékezetek, kisbetű, szóköz és írásjelek nem számítanak', () => {
    const p = { kind: 'text' as const };
    expect(normalizeAnswer(p, 'Árvíztűrő Tükörfúrógép!')).toBe('arvizturotukorfurogep');
    expect(normalizeAnswer(p, ' E-gér ')).toBe('eger');
  });
  it('sequence: vesszővel összefűzve', () => {
    expect(normalizeAnswer({ kind: 'sequence' }, ['nap', 'hold'])).toBe('nap,hold');
  });
  it('a séma elutasítja a rövid sót, a sequence symbols nélkül, és a hiányzó kezdőállapotot', () => {
    const bad = (patch: object) =>
      explorationSchema.safeParse({ ...structuredClone(def), ...patch }).success;
    expect(bad({})).toBe(true);
    expect(bad({ start: 'nincs' })).toBe(false);
    expect(bad({ puzzles: [{ ...def.puzzles[0], salt: 'abc' }] })).toBe(false);
    expect(bad({ puzzles: [{ ...def.puzzles[0], kind: 'sequence' }] })).toBe(false);
  });
});

describe('exploration: tisztaság', () => {
  it('a bemenetet nem módosítja (befagyasztott bemenet)', () => {
    const freeze = <T>(v: T): T => {
      if (v && typeof v === 'object') {
        Object.values(v).forEach(freeze);
        Object.freeze(v);
      }
      return v;
    };
    const { state, core: c } = start(core({ items: ['rezkulcs'] }));
    const fs = freeze(structuredClone(state));
    const fc = freeze(structuredClone(c));
    expect(() =>
      explorationEngine.applyAction(
        def,
        fc,
        fs,
        { type: 'interact', objectId: 'fiok', verb: 'use', itemId: 'rezkulcs' },
        1,
        view,
      ),
    ).not.toThrow();
  });

  it('describe és routeId a helyszínt adják', () => {
    const { state } = start();
    expect(explorationEngine.describe(def, state)).toEqual({ title: 'Szoba', place: 'Szoba' });
    expect(explorationEngine.routeId(state)).toBe('szoba');
  });
});

describe('exploration: állapot típus', () => {
  it('a state típus illeszkedik a sémához', () => {
    const s: ExplorationState = start().state;
    expect(explorationEngine.parseState(s, 1)).toEqual(s);
    expect(() => explorationEngine.parseState({ ...s, extra: 1 }, 1)).toThrow();
    expect(() => explorationEngine.parseState(s, 2)).toThrow(/verzió/);
  });
});
