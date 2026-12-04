import { z } from 'zod';
import { visibleStatements, visibleTopics } from '../core/dialogue';
import type { RngState } from '../core/rng';
import {
  explorationEngine,
  explorationView,
  holds,
  runExploreEffects,
  type ExplorationAction,
  type ExplorationState,
  type ExplorationView,
} from '../explore/engine';
import type { ExplorationDef, Localized } from '../explore/schema';
import type { BookView, ChapterEngine, EngineEvent, StepResult } from '../host/types';
import { idSchema } from '../schema';
import type { CoreState } from '../state/gameStateV2';
import { townSchema, type Npc, type TownDef } from './schema';
import { validateTown } from './validate';

export const TOWN_ENGINE_VERSION = 1;
const DEFAULT_WAITS = [15, 30, 60];
const DEFAULT_TALK = 10;

export interface TownState {
  /** Az exploration-állapot (a hurok újraindulásakor `null`: friss belépés). */
  explore: ExplorationState | null;
  /** Az ebben a hurokban elhangzott állítások. */
  heard: string[];
  /** A hurkokon át megfigyelt menetrend: `személy@helyszín@perc`. Megmarad. */
  seen: string[];
  /** A hurkokon át valaha hallott állítások (napló). Megmarad. */
  known: string[];
}

export type TownAction =
  | ExplorationAction
  | { type: 'talk'; npc: string; topic: string }
  | { type: 'wait'; minutes: number };

const exploreStateSchema = z.unknown();
const stateSchema = z.strictObject({
  explore: exploreStateSchema.nullable(),
  heard: z.array(idSchema),
  seen: z.array(z.string()),
  known: z.array(idSchema),
});

const T = {
  noOne: { hu: 'Nincs itt senki, akivel beszélhetnél.', en: 'There is no one here to talk to.' },
  waited: { hu: 'Vársz.', en: 'You wait.' },
};

const asExplore = (def: TownDef) => def as unknown as ExplorationDef;

/** Hol van most a személy (a menetrend első illeszkedő sora), ha egyáltalán jelen van. */
export function whereIs(npc: Npc, clock: number | undefined): Npc['schedule'][number] | undefined {
  if (clock === undefined) return undefined;
  return npc.schedule.find((e) => e.from <= clock && clock < e.to);
}

function explore(st: TownState): ExplorationState {
  if (!st.explore) throw new Error('A város állapota még nincs inicializálva.');
  return st.explore;
}

/** Az aktuális helyszínen jelen lévő, beszélhető személyek. */
export function npcsHere(def: TownDef, core: CoreState, st: TownState): Npc[] {
  const ex = explore(st);
  return def.npcs.filter((n) => {
    const at = whereIs(n, core.clock);
    return at?.at === ex.locationId && holds(asExplore(def), core, ex, n.present);
  });
}

const pending = (def: TownDef, core: CoreState, st: TownState, topic: Npc['topics'][number]) =>
  visibleStatements(topic, (c) => holds(asExplore(def), core, explore(st), c)).filter(
    (s) => !st.heard.includes(s.id),
  );

function sightings(def: TownDef, core: CoreState, st: TownState): string[] {
  const ex = st.explore;
  if (!ex || core.clock === undefined) return st.seen;
  const add = npcsHere(def, core, st).map(
    (n) => `${n.id}@${ex.locationId}@${whereIs(n, core.clock)!.from}`,
  );
  const fresh = add.filter((x) => !st.seen.includes(x));
  return fresh.length ? [...st.seen, ...fresh] : st.seen;
}

// ---------- Nézetmodell ----------

export interface TownView {
  explore: ExplorationView;
  people: Array<{
    id: string;
    name: Localized;
    role?: Localized;
    portrait?: string;
    activity?: Localized;
    topics: Array<{ id: string; label: Localized; fresh: boolean; cost: number }>;
    heard: Array<{ id: string; text: Localized }>;
  }>;
  /** A város teljes térképe (a helyszínek mindig ismertek), utazási idővel az aktuális helyről. */
  places: Array<{ id: string; title: Localized; x: number; y: number; current: boolean }>;
  waits: number[];
  /** Megfigyelt menetrend (hurkokon át), helyszín és idő szerint rendezve. */
  schedule: Array<{
    npc: string;
    name: Localized;
    location: string;
    place: Localized;
    from: number;
    to: number;
    activity?: Localized;
  }>;
  /** Amit tudok: a mag nyomai közül a nevesítettek. */
  notes: Array<{ id: string; title: Localized; text: Localized }>;
  /** A hurkokon át hallott állítások személyenként. */
  journal: Array<{ npc: string; name: Localized; lines: Localized[] }>;
}

export function townView(def: TownDef, core: CoreState, st: TownState, book: BookView): TownView {
  const ex = explore(st);
  const ed = asExplore(def);
  const here = npcsHere(def, core, st);
  const order = new Map(st.heard.map((id, i) => [id, i]));
  const title = (id: string) => def.locations.find((l) => l.id === id)?.title ?? { hu: id };
  return {
    explore: explorationView(ed, core, ex, book),
    people: here.map((n) => ({
      id: n.id,
      name: n.name,
      ...(n.role ? { role: n.role } : {}),
      ...(n.portrait ? { portrait: n.portrait } : {}),
      ...(whereIs(n, core.clock)?.activity ? { activity: whereIs(n, core.clock)!.activity } : {}),
      topics: visibleTopics(n, (c) => holds(ed, core, ex, c)).map((t) => ({
        id: t.id,
        label: t.label,
        fresh: pending(def, core, st, t).length > 0,
        cost: t.cost?.minutes ?? DEFAULT_TALK,
      })),
      heard: n.topics
        .flatMap((t) => t.statements)
        .filter((s) => order.has(s.id))
        .sort((a, b) => order.get(a.id)! - order.get(b.id)!)
        .map((s) => ({ id: s.id, text: s.text })),
    })),
    places: def.locations
      .filter((l) => l.map)
      .map((l) => ({
        id: l.id,
        title: l.title,
        x: l.map!.x,
        y: l.map!.y,
        current: l.id === ex.locationId,
      })),
    waits: def.waits ?? DEFAULT_WAITS,
    schedule: sightings(def, core, st)
      .map((key) => {
        const [npcId, location, from] = key.split('@');
        const npc = def.npcs.find((n) => n.id === npcId);
        const entry = npc?.schedule.find((e) => e.at === location && e.from === Number(from));
        return npc && entry
          ? {
              npc: npc.id,
              name: npc.name,
              location,
              place: title(location),
              from: entry.from,
              to: entry.to,
              ...(entry.activity ? { activity: entry.activity } : {}),
            }
          : undefined;
      })
      .filter((x): x is NonNullable<typeof x> => x !== undefined)
      .sort((a, b) => a.from - b.from || a.name.hu.localeCompare(b.name.hu)),
    notes: def.notes.filter((n) => core.clues.includes(n.id)),
    journal: def.npcs
      .map((n) => ({
        npc: n.id,
        name: n.name,
        lines: n.topics
          .flatMap((t) => t.statements)
          .filter((s) => st.known.includes(s.id))
          .map((s) => s.text),
      }))
      .filter((j) => j.lines.length > 0),
  };
}

// ---------- A motor ----------

const wrap = (st: TownState, ex: ExplorationState): TownState => ({ ...st, explore: ex });

export const townEngine: ChapterEngine<TownDef, TownState, TownAction> = {
  id: 'town',
  version: TOWN_ENGINE_VERSION,

  parseDefinition: (raw) => townSchema.parse(raw),
  parseState: (raw, savedVersion) => {
    if (savedVersion !== TOWN_ENGINE_VERSION)
      throw new Error(`Nem támogatott town állapotverzió: ${savedVersion}.`);
    const st = stateSchema.parse(raw);
    return {
      ...st,
      explore: st.explore === null ? null : explorationEngine.parseState(st.explore, 1),
    };
  },
  validate: (def, book) =>
    validateTown(def, {
      itemIds: book.items.map((i) => i.id),
      chapterIds: book.chapterIds,
      hasClock: book.hasClock ?? true,
      hasCharacter: book.heroes.length > 0,
    }).errors,

  enter: (def, ctx, saved) => {
    const base: TownState = saved ?? { explore: null, heard: [], seen: [], known: [] };
    const entered = explorationEngine.enter(asExplore(def), ctx, base.explore ?? undefined);
    const st = wrap(base, entered.state);
    return { state: { ...st, seen: sightings(def, entered.core, st) }, core: entered.core };
  },

  getActions: (def, core, st, view) => {
    const actions: TownAction[] = explorationEngine.getActions(
      asExplore(def),
      core,
      explore(st),
      view,
    );
    for (const n of npcsHere(def, core, st))
      for (const t of visibleTopics(n, (c) => holds(asExplore(def), core, explore(st), c)))
        if (pending(def, core, st, t).length)
          actions.push({ type: 'talk', npc: n.id, topic: t.id });
    for (const minutes of def.waits ?? DEFAULT_WAITS) actions.push({ type: 'wait', minutes });
    return actions;
  },

  applyAction: (def, core0, st0, action, rng: RngState, view): StepResult<TownState> => {
    if (action.type === 'talk' || action.type === 'wait') {
      let core = core0;
      let st = st0;
      const events: EngineEvent[] = [];
      let exit;
      const tick = (minutes: number) => {
        if (core.clock === undefined || minutes <= 0) return;
        events.push({ type: 'clock', from: core.clock, to: core.clock + minutes });
        core = { ...core, clock: core.clock + minutes };
      };
      if (action.type === 'wait') {
        if (!(def.waits ?? DEFAULT_WAITS).includes(action.minutes))
          throw new Error(`Ennyi ideig nem lehet várni: ${action.minutes} perc.`);
        tick(action.minutes);
        events.push({ type: 'message', text: T.waited });
      } else {
        const npc = npcsHere(def, core0, st0).find((n) => n.id === action.npc);
        if (!npc) {
          events.push({ type: 'message', text: T.noOne });
        } else {
          const topic = visibleTopics(npc, (c) =>
            holds(asExplore(def), core0, explore(st0), c),
          ).find((t) => t.id === action.topic);
          if (!topic) throw new Error(`A(z) „${action.topic}" téma most nem kérdezhető.`);
          tick(topic.cost?.minutes ?? DEFAULT_TALK);
          for (;;) {
            const next = pending(def, core, st, topic)[0];
            if (!next) break;
            st = {
              ...st,
              heard: [...st.heard, next.id],
              known: st.known.includes(next.id) ? st.known : [...st.known, next.id],
            };
            events.push({ type: 'message', text: next.text });
            const r = runExploreEffects(asExplore(def), core, explore(st), next.effects);
            core = r.core;
            st = wrap(st, r.st);
            events.push(...r.events);
            if (r.exit) {
              exit = r.exit;
              break;
            }
          }
        }
      }
      st = { ...st, seen: sightings(def, core, st) };
      return { core, state: st, rng, events, ...(exit ? { exit } : {}) };
    }
    const r = explorationEngine.applyAction(asExplore(def), core0, explore(st0), action, rng, view);
    const st = wrap(st0, r.state);
    return { ...r, state: { ...st, seen: sightings(def, r.core, st) } };
  },

  onLoopReset: (_def, st) => ({ explore: null, heard: [], seen: st.seen, known: st.known }),

  describe: (def, st) => {
    const loc = def.locations.find((l) => l.id === st.explore?.locationId) ?? def.locations[0];
    return { title: loc.title.hu, place: loc.title.hu };
  },
  routeId: (st) => st.explore?.locationId ?? 'varos',
};
