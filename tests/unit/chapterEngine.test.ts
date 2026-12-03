import { beforeEach, describe, expect, it } from 'vitest';
import { createRng } from '../../src/engine/core/rng';
import {
  getEngine,
  hasEngine,
  registerEngine,
  resetEnginesForTest,
} from '../../src/engine/host/registry';
import {
  applyChoice,
  createInitialState,
  getAvailableChoices,
} from '../../src/engine/story/engine';
import { initialStoryCore, storyEngine } from '../../src/engine/story/chapterEngine';
import { listBookIds, loadBookContent } from '../../tools/lib/goldenTrace';

const deepFreeze = <T>(v: T): T => {
  if (v && typeof v === 'object') {
    Object.values(v).forEach(deepFreeze);
    Object.freeze(v);
  }
  return v;
};

describe('motor-nyilvántartás', () => {
  beforeEach(() => resetEnginesForTest());

  it('regisztrál és visszaad', () => {
    registerEngine(storyEngine);
    expect(hasEngine('story')).toBe(true);
    expect(getEngine('story')).toBe(storyEngine);
  });

  it('ismeretlen azonosítóra és dupla regisztrációra hibát dob', () => {
    expect(() => getEngine('nincs')).toThrow(/Ismeretlen fejezetmotor/);
    registerEngine(storyEngine);
    expect(() => registerEngine(storyEngine)).toThrow(/már regisztrálva/);
  });
});

describe.each(listBookIds())('story motor az interfészen: %s', (bookId) => {
  const content = loadBookContent(bookId);
  const view = { heroes: content.heroes, items: content.items };
  const def = storyEngine.parseDefinition(JSON.parse(JSON.stringify(content.story)));

  it('lépésről lépésre azonos a mai motorral (állapot, rng, befejezés), minden hősre', () => {
    for (const hero of content.heroes) {
      let legacy = createInitialState(content, hero.id);
      let lrng = createRng(7);
      const entered = storyEngine.enter(def, { core: initialStoryCore(content, hero.id), view });
      let core = entered.core;
      let state = entered.state;
      let rng = createRng(7);
      for (let i = 0; i < 300 && legacy.endingId === null; i++) {
        const choices = getAvailableChoices(content, legacy);
        const actions = storyEngine.getActions(def, core, state, view);
        expect(actions.map((a) => (a as { choiceId: string }).choiceId)).toEqual(
          choices.map((c) => c.id),
        );
        const pick = choices[i % choices.length];
        const res = applyChoice(content, legacy, pick.id, lrng);
        legacy = res.state;
        lrng = res.rng;
        const step = storyEngine.applyAction(
          def,
          deepFreeze(structuredClone(core)),
          deepFreeze(structuredClone(state)),
          { type: 'choose', choiceId: pick.id },
          rng,
          view,
        );
        core = step.core;
        state = step.state;
        rng = step.rng;
        expect(state.nodeId).toBe(legacy.nodeId);
        expect(core.stats).toEqual(legacy.stats);
        expect(core.items).toEqual(legacy.items);
        expect(core.flags).toEqual(legacy.flags);
        expect(rng).toBe(lrng);
        expect(step.exit?.kind === 'ending' ? step.exit.endingId : null).toBe(legacy.endingId);
        expect(JSON.parse(JSON.stringify(state))).toEqual(state);
      }
    }
  });

  it('a validáció megegyezik a mai tartalom-ellenőrzéssel (hibátlan)', () => {
    expect(storyEngine.validate(def, view)).toEqual([]);
  });
});

describe('story motor: állapot és belépés', () => {
  const content = loadBookContent(listBookIds()[0]);
  const view = { heroes: content.heroes, items: content.items };
  const def = storyEngine.parseDefinition(content.story);

  it('belépés: alapból a kezdőcsomópont, entry-vel a megadott, mentettel a mentett', () => {
    const core = initialStoryCore(content, content.heroes[0].id);
    expect(storyEngine.enter(def, { core, view }).state.nodeId).toBe(def.startNodeId);
    const other = def.nodes[1].id;
    expect(storyEngine.enter(def, { core, view, entry: other }).state.nodeId).toBe(other);
    expect(
      storyEngine.enter(def, { core, view, entry: other }, { nodeId: def.nodes[2].id }).state
        .nodeId,
    ).toBe(def.nodes[2].id);
    expect(() => storyEngine.enter(def, { core, view, entry: 'nincs_ilyen' })).toThrow();
  });

  it('parseState érvényesít és verziót ellenőriz', () => {
    expect(storyEngine.parseState({ nodeId: 'a' }, 1)).toEqual({ nodeId: 'a' });
    expect(() => storyEngine.parseState({ nodeId: 'a', x: 1 }, 1)).toThrow();
    expect(() => storyEngine.parseState({ nodeId: 'a' }, 2)).toThrow(/verzió/);
  });

  it('karakter nélküli mag esetén érthető hibát ad', () => {
    expect(() =>
      storyEngine.getActions(
        def,
        { items: [], flags: {}, counters: {}, clues: [] },
        { nodeId: def.startNodeId },
        view,
      ),
    ).toThrow(/karakter modul/);
  });

  it('describe a csomópont címét adja', () => {
    expect(storyEngine.describe(def, { nodeId: def.startNodeId }).title).toBe(def.nodes[0].title);
  });
});
