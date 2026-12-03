import { explorationSchema, type ExplorationDef } from '../../src/engine/explore/schema';
import { puzzleHash } from '../../src/engine/explore/puzzle';

export const SALT = '0123456789abcdef0123456789abcdef';
export const hash = (answer: string) => puzzleHash(SALT, answer);
export const L = (hu: string) => ({ hu });

export const sampleExploration: ExplorationDef = explorationSchema.parse({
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
