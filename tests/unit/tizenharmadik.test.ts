import { existsSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import { loadBook } from '../../src/engine/host/loadBook';
import { resetEnginesForTest } from '../../src/engine/host/registry';
import { explorationView, type ExplorationState } from '../../src/engine/explore/engine';
import type { ExplorationDef } from '../../src/engine/explore/schema';
import {
  readBookFiles,
  readWalkthrough,
  replayWalkthrough,
  type Walkthrough,
} from '../../tools/lib/bookTools';

const DIR = 'adventures/tizenharmadik-szoba';
const base = () => readWalkthrough(DIR)!;
const play = (w: Walkthrough) => replayWalkthrough(loadBook(readBookFiles(DIR)), w).host;
const upTo = (pred: (s: Walkthrough['steps'][number]) => boolean) => {
  const w = base();
  return { ending: '', steps: w.steps.slice(0, w.steps.findIndex(pred) + 1) };
};

describe('A tizenharmadik szoba', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  it('a könyv betöltése hibátlan, és minden kép (háttér, sprite) létezik', () => {
    const loaded = loadBook(readBookFiles(DIR));
    expect(loaded.errors).toEqual([]);
    const def = loaded.book.chapters.kastely.def as ExplorationDef;
    const images = def.locations.flatMap((l) => [
      l.image,
      ...(l.imageVariants ?? []).map((v) => v.image),
      ...l.hotspots.flatMap((h) => Object.values(h.sprites ?? {})),
    ]);
    for (const image of images) expect(existsSync(`${DIR}/${image}`), image).toBe(true);
    // Szabadulószoba: minden tárgynak van képe a jeleneten.
    for (const l of def.locations) for (const h of l.hotspots) expect(h.sprites, h.id).toBeTruthy();
  });

  it('a megoldókulcs éjfél előtt kijut', () => {
    const host = play(base());
    expect(host.game.book.endingId).toBe('szabad');
    expect(host.game.core.clock!).toBeLessThan(24 * 60);
  });

  it('a pince zseblámpa nélkül sötét, a láda nem látszik', () => {
    const loaded = loadBook(readBookFiles(DIR));
    const host = replayWalkthrough(loaded, {
      ending: '',
      steps: [
        { type: 'choose', choiceId: 'felall' },
        { type: 'interact', objectId: 'szonyeg', verb: 'push' },
        { type: 'interact', objectId: 'rezkulcs_obj', verb: 'take' },
        { type: 'move', exitId: 'e_dolg' },
        { type: 'interact', objectId: 'fiok', verb: 'use', itemId: 'rezkulcs' },
        { type: 'interact', objectId: 'festmeny', verb: 'push' },
        { type: 'input', objectId: 'szef', puzzleId: 'szefkod', value: '1311' },
        { type: 'interact', objectId: 'pincekulcs_obj', verb: 'take' },
        { type: 'move', exitId: 'd_elo' },
        { type: 'move', exitId: 'e_pince' },
      ],
    }).host;
    const def = loaded.book.chapters.kastely.def as ExplorationDef;
    const view = explorationView(
      def,
      host.game.core,
      host.game.book.chapters.kastely.state as ExplorationState,
      loaded.book.view,
    );
    expect(view.location.id).toBe('pince');
    expect(view.location.image).toBe('images/pince_sotet.svg');
    expect(view.hotspots).toEqual([]);
  });

  it('a tárgyképek követik az állapotot (szőnyeg, fiók, széf)', () => {
    const loaded = loadBook(readBookFiles(DIR));
    const def = loaded.book.chapters.kastely.def as ExplorationDef;
    const host = play(upTo((s) => s.type === 'input' && s.objectId === 'szef'));
    const view = explorationView(
      def,
      host.game.core,
      host.game.book.chapters.kastely.state as ExplorationState,
      loaded.book.view,
    );
    const sprite = (id: string) => view.hotspots.find((h) => h.objectId === id)?.sprite;
    expect(sprite('fiok')).toBe('images/drawer_ures.svg');
    expect(sprite('festmeny')).toBe('images/painting_moved.svg');
    expect(sprite('szef')).toBe('images/safe_open.svg');
  });

  it('ha éjfélig nem jut ki, a ház megtartja', () => {
    const w = base();
    // Hálószoba és előcsarnok között ingázva az idő elfogy.
    const steps = w.steps.slice(0, 1);
    for (let i = 0; i < 20; i++)
      steps.push({ type: 'move', exitId: 'e_fel' }, { type: 'move', exitId: 'h_le' });
    const host = play({ ending: '', steps });
    expect(host.game.book.endingId).toBe('ejfel');
  });
});
