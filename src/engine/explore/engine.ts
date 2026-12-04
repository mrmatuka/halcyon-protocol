import { z } from 'zod';
import { evaluateCondition } from '../core/conditions';
import { performCheck } from '../core/checks';
import { applyEffect } from '../core/effects';
import { coreToLegacy, legacyToCore } from '../core/legacyBridge';
import type { RngState } from '../core/rng';
import type { ChapterEngine, ChapterExit, EngineEvent, BookView, StepResult } from '../host/types';
import { idSchema, type Condition } from '../schema';
import type { CoreState } from '../state/gameStateV2';
import { isCorrectAnswer } from './puzzle';
import { validateExploration } from './validate';
import {
  explorationSchema,
  type Combination,
  type ExploreCondition,
  type ExploreEffect,
  type ExplorationDef,
  type Interaction,
  type Localized,
  type Shape,
  type Verb,
} from './schema';

export const EXPLORATION_ENGINE_VERSION = 1;

export interface PuzzleProgress {
  attempts: number;
  hints: number;
  solved: boolean;
}

export interface ExplorationState {
  locationId: string;
  visited: string[];
  revealed: string[];
  objectStates: Record<string, string>;
  used: string[];
  puzzles: Record<string, PuzzleProgress>;
}

export type ExplorationAction =
  | { type: 'move'; exitId: string; locked?: boolean; lockedText?: Localized }
  | { type: 'interact'; objectId: string; verb: Verb; itemId?: string; useCard?: boolean }
  | { type: 'combine'; a: string; b: string }
  | { type: 'input'; objectId: string; puzzleId: string; value?: string | string[] }
  | { type: 'hint'; puzzleId: string }
  | { type: 'useHealCard' };

const sortedUnique = (a: readonly string[]) => [...new Set(a)].sort();

const stateSchema = z.strictObject({
  locationId: idSchema,
  visited: z.array(idSchema),
  revealed: z.array(idSchema),
  objectStates: z.record(idSchema, idSchema),
  used: z.array(z.string()),
  puzzles: z.record(
    idSchema,
    z.strictObject({
      attempts: z.number().int().min(0),
      hints: z.number().int().min(0),
      solved: z.boolean(),
    }),
  ),
});

const T = {
  wrongItem: { hu: 'Ez így nem működik.', en: "That doesn't work." },
  nothing: { hu: 'Nem történik semmi.', en: 'Nothing happens.' },
  noCombo: { hu: 'Ezek nem illenek össze.', en: "These don't fit together." },
};

// ---------- Lekérdezések ----------

const locationOf = (def: ExplorationDef, id: string) => {
  const loc = def.locations.find((l) => l.id === id);
  if (!loc) throw new Error(`Ismeretlen helyszín: „${id}".`);
  return loc;
};
const objectOf = (def: ExplorationDef, id: string) => {
  const obj = def.objects.find((o) => o.id === id);
  if (!obj) throw new Error(`Ismeretlen objektum: „${id}".`);
  return obj;
};
const objectState = (def: ExplorationDef, st: ExplorationState, id: string): string =>
  st.objectStates[id] ?? objectOf(def, id).initial;

export function holds(
  def: ExplorationDef,
  core: CoreState,
  st: ExplorationState,
  cond: ExploreCondition | undefined,
): boolean {
  if (!cond) return true;
  switch (cond.type) {
    case 'objectState':
      return objectState(def, st, cond.object) === cond.state;
    case 'atLocation':
      return st.locationId === cond.location;
    case 'visitedLocation':
      return st.visited.includes(cond.location);
    case 'puzzleSolved':
      return st.puzzles[cond.puzzle]?.solved ?? false;
    case 'all':
      return cond.conditions.every((c) => holds(def, core, st, c));
    case 'any':
      return cond.conditions.some((c) => holds(def, core, st, c));
    case 'not':
      return !holds(def, core, st, cond.condition);
    default:
      return evaluateCondition(cond as Condition, core);
  }
}

function visibleObjectIds(def: ExplorationDef, core: CoreState, st: ExplorationState): string[] {
  const loc = locationOf(def, st.locationId);
  return sortedUnique(
    loc.hotspots.filter((h) => holds(def, core, st, h.visible)).map((h) => h.object),
  ).sort((a, b) => objectIndex(def, a) - objectIndex(def, b));
}
const objectIndex = (def: ExplorationDef, id: string) => def.objects.findIndex((o) => o.id === id);

function matchesState(def: ExplorationDef, st: ExplorationState, i: Interaction, objectId: string) {
  if (i.state === undefined) return true;
  const cur = objectState(def, st, objectId);
  return Array.isArray(i.state) ? i.state.includes(cur) : i.state === cur;
}

/** A deklarációs sorrendben első érvényes interakció (docs/exploration-spec.md 2.7). */
function findInteraction(
  def: ExplorationDef,
  core: CoreState,
  st: ExplorationState,
  objectId: string,
  verb: Verb,
  itemId?: string,
  puzzleId?: string,
): Interaction | undefined {
  return objectOf(def, objectId).interactions.find(
    (i) =>
      i.verb === verb &&
      (verb !== 'use' || i.item === itemId) &&
      (puzzleId === undefined || i.puzzle === puzzleId) &&
      matchesState(def, st, i, objectId) &&
      holds(def, core, st, i.when) &&
      !(i.once && st.used.includes(`${objectId}.${i.id}`)),
  );
}

function combinationFor(
  def: ExplorationDef,
  core: CoreState,
  st: ExplorationState,
  a: string,
  b: string,
): Combination | undefined {
  return def.combinations.find(
    (c) =>
      ((c.a === a && c.b === b) || (c.a === b && c.b === a)) &&
      (!c.at || c.at.includes(st.locationId)) &&
      holds(def, core, st, c.when),
  );
}

// ---------- Hatások ----------

interface Working {
  core: CoreState;
  st: ExplorationState;
  events: EngineEvent[];
  exit?: ChapterExit;
}

function advanceClock(w: Working, minutes: number) {
  if (w.core.clock === undefined || minutes <= 0) return;
  const from = w.core.clock;
  w.core = { ...w.core, clock: from + minutes };
  w.events.push({ type: 'clock', from, to: from + minutes });
}

function visit(st: ExplorationState, location: string): ExplorationState {
  return {
    ...st,
    locationId: location,
    visited: sortedUnique([...st.visited, location]),
    revealed: st.revealed.filter((l) => l !== location),
  };
}

function setObject(def: ExplorationDef, st: ExplorationState, id: string, state: string) {
  const obj = objectOf(def, id);
  if (!obj.states.some((s) => s.id === state))
    throw new Error(`Ismeretlen állapot: „${id}.${state}".`);
  const objectStates = { ...st.objectStates };
  if (state === obj.initial) delete objectStates[id];
  else objectStates[id] = state;
  return { ...st, objectStates };
}

function coreDiffEvents(before: CoreState, after: CoreState): EngineEvent[] {
  const events: EngineEvent[] = [];
  for (const itemId of after.items.filter((i) => !before.items.includes(i)))
    events.push({ type: 'itemGained', itemId });
  for (const itemId of before.items.filter((i) => !after.items.includes(i)))
    events.push({ type: 'itemLost', itemId });
  for (const clueId of after.clues.filter((c) => !before.clues.includes(c)))
    events.push({ type: 'clueGained', clueId });
  for (const [counter, to] of Object.entries(after.counters)) {
    const from = before.counters[counter] ?? 0;
    if (from !== to) events.push({ type: 'counterChanged', counter, from, to });
  }
  return events;
}

function runEffects(
  def: ExplorationDef,
  w: Working,
  effects: readonly ExploreEffect[] | undefined,
) {
  for (const e of effects ?? []) {
    switch (e.type) {
      case 'setObjectState':
        w.st = setObject(def, w.st, e.object, e.state);
        break;
      case 'moveTo':
        locationOf(def, e.location);
        w.st = visit(w.st, e.location);
        break;
      case 'revealLocation':
        locationOf(def, e.location);
        if (!w.st.visited.includes(e.location))
          w.st = { ...w.st, revealed: sortedUnique([...w.st.revealed, e.location]) };
        break;
      case 'advanceClock':
        advanceClock(w, e.minutes);
        break;
      case 'goToChapter':
        w.exit = {
          kind: 'goToChapter',
          chapterId: e.chapterId,
          ...(e.entry ? { entry: e.entry } : {}),
        };
        break;
      default: {
        const before = w.core;
        w.core = applyEffect(w.core, e);
        w.events.push(...coreDiffEvents(before, w.core));
      }
    }
  }
}

/** Hatáslista futtatása egy exploration (vagy arra épülő) fejezet állapotán. Tiszta. */
export function runExploreEffects(
  def: ExplorationDef,
  core: CoreState,
  st: ExplorationState,
  effects: readonly ExploreEffect[] | undefined,
): { core: CoreState; st: ExplorationState; events: EngineEvent[]; exit?: ChapterExit } {
  const w: Working = { core, st, events: [] };
  runEffects(def, w, effects);
  return { core: w.core, st: w.st, events: w.events, ...(w.exit ? { exit: w.exit } : {}) };
}

/** A hős gyógyító kártyájának értéke, ha a kártya még nem használt (karakter modul nélkül vagy kártya nélkül `null`). */
function healAmount(core: CoreState, view: BookView): number | null {
  if (core.cardUsed !== false || core.heroId === undefined) return null;
  const hero = core.customHero ?? view.heroes.find((h) => h.id === core.heroId);
  const opt = hero?.card.options.find((o) => o.type === 'heal');
  return opt && opt.type === 'heal' ? opt.amount : null;
}

const message = (w: Working, text: Localized) => w.events.push({ type: 'message', text });

// ---------- Nézetmodell (a UI-nak; tiszta) ----------

export interface ExplorationView {
  location: { id: string; title: Localized; image: string };
  hotspots: Array<{
    id: string;
    objectId: string;
    name: Localized;
    area: Shape;
    /** Az objektum jelenlegi állapotához tartozó tárgykép (ha van). */
    sprite?: string;
    state: string;
  }>;
  exits: Array<{
    id: string;
    label: Localized;
    area: Shape;
    locked: boolean;
    lockedText?: Localized;
  }>;
  /** Látható objektumok az aktuális állapotuk szövegével és az elérhető műveletekkel. */
  objects: Array<{
    id: string;
    name: Localized;
    text: Localized;
    verbs: Verb[];
    /** Használható tárgyak (a jelenlegi készletből). */
    useItems: string[];
    puzzleId?: string;
    puzzleSolved?: boolean;
  }>;
  /** Térkép: ismert helyszínek (látogatott vagy feltárt) és az aktuális. */
  map: Array<{
    id: string;
    title: Localized;
    x: number;
    y: number;
    status: 'current' | 'visited' | 'known';
  }>;
  combinations: Array<{ a: string; b: string }>;
}

/** A jelenlegi helyszín megjeleníthető állapota. A UI csak ezt olvassa, szabályt nem ismétel. */
export function explorationView(
  def: ExplorationDef,
  core: CoreState,
  st: ExplorationState,
  book: BookView,
): ExplorationView {
  const loc = locationOf(def, st.locationId);
  const actions = explorationEngine.getActions(def, core, st, book);
  const hotspots = loc.hotspots
    .filter((h) => holds(def, core, st, h.visible))
    .map((h) => {
      const obj = objectOf(def, h.object);
      const state = st.objectStates[h.object] ?? obj.initial;
      const sprite = h.sprites?.[state] ?? h.sprites?.default;
      return {
        id: h.id,
        objectId: h.object,
        name: obj.name,
        area: h.area,
        state,
        ...(sprite ? { sprite } : {}),
      };
    });
  const exits = loc.exits
    .filter((e) => holds(def, core, st, e.visible))
    .map((e) => {
      const locked = !holds(def, core, st, e.enabled);
      return {
        id: e.id,
        label: e.label,
        area: e.area,
        locked,
        ...(locked && e.lockedText ? { lockedText: e.lockedText } : {}),
      };
    });
  const objects = visibleObjectIds(def, core, st).map((id) => {
    const obj = objectOf(def, id);
    const cur = objectState(def, st, id);
    const input = actions.find((a) => a.type === 'input' && a.objectId === id);
    return {
      id,
      name: obj.name,
      text: obj.states.find((x) => x.id === cur)?.text ?? obj.name,
      verbs: actions
        .filter((a) => a.type === 'interact' && a.objectId === id && a.verb !== 'use')
        .map((a) => (a as { verb: Verb }).verb),
      useItems: actions
        .filter((a) => a.type === 'interact' && a.objectId === id && a.verb === 'use')
        .map((a) => (a as { itemId: string }).itemId),
      ...(input && input.type === 'input' ? { puzzleId: input.puzzleId } : {}),
    };
  });
  const known = new Set([...st.visited, ...st.revealed, st.locationId]);
  const map = def.locations
    .filter((l) => l.map && known.has(l.id))
    .map((l) => ({
      id: l.id,
      title: l.title,
      x: l.map!.x,
      y: l.map!.y,
      status: (l.id === st.locationId
        ? 'current'
        : st.visited.includes(l.id)
          ? 'visited'
          : 'known') as 'current' | 'visited' | 'known',
    }));
  return {
    location: {
      id: loc.id,
      title: loc.title,
      // Az első teljesülő képváltozat (pl. sötét pince lámpa nélkül), különben az alapkép.
      image: loc.imageVariants?.find((v) => holds(def, core, st, v.when))?.image ?? loc.image,
    },
    hotspots,
    exits,
    objects,
    map,
    combinations: actions
      .filter((a) => a.type === 'combine')
      .map((a) => ({ a: (a as { a: string }).a, b: (a as { b: string }).b })),
  };
}

// ---------- A motor ----------

export const explorationEngine: ChapterEngine<ExplorationDef, ExplorationState, ExplorationAction> =
  {
    id: 'exploration',
    version: EXPLORATION_ENGINE_VERSION,

    parseDefinition: (raw) => explorationSchema.parse(raw),
    parseState: (raw, savedVersion) => {
      if (savedVersion !== EXPLORATION_ENGINE_VERSION)
        throw new Error(`Nem támogatott exploration állapotverzió: ${savedVersion}.`);
      return stateSchema.parse(raw);
    },
    validate: (def, book) =>
      validateExploration(def, {
        itemIds: book.items.map((i) => i.id),
        chapterIds: book.chapterIds,
        hasClock: book.hasClock ?? true,
        hasCharacter: book.heroes.length > 0,
      }).errors,

    enter: (def, ctx, saved) => {
      const target = ctx.entry ?? saved?.locationId ?? def.start;
      locationOf(def, target);
      const base: ExplorationState = saved ?? {
        locationId: target,
        visited: [],
        revealed: [],
        objectStates: {},
        used: [],
        puzzles: {},
      };
      return { state: visit(base, target), core: ctx.core };
    },

    getActions: (def, core, st, view) => {
      const actions: ExplorationAction[] = [];
      const loc = locationOf(def, st.locationId);
      for (const exit of loc.exits) {
        if (!holds(def, core, st, exit.visible)) continue;
        const locked = !holds(def, core, st, exit.enabled);
        actions.push(
          locked
            ? { type: 'move', exitId: exit.id, locked: true, lockedText: exit.lockedText }
            : { type: 'move', exitId: exit.id },
        );
      }
      const reachablePuzzles = new Set<string>();
      for (const objectId of visibleObjectIds(def, core, st)) {
        const obj = objectOf(def, objectId);
        const verbs = new Set<Verb>(['examine']);
        for (const i of obj.interactions) {
          if (i.verb === 'use' || i.verb === 'input') continue;
          if (findInteraction(def, core, st, objectId, i.verb)) verbs.add(i.verb);
        }
        for (const verb of verbs) actions.push({ type: 'interact', objectId, verb });
        for (const i of obj.interactions.filter((x) => x.verb === 'input')) {
          if (
            findInteraction(def, core, st, objectId, 'input', undefined, i.puzzle) === i &&
            i.puzzle
          ) {
            if (st.puzzles[i.puzzle]?.solved) continue;
            reachablePuzzles.add(i.puzzle);
            actions.push({ type: 'input', objectId, puzzleId: i.puzzle });
          }
        }
        for (const itemId of core.items) {
          if (findInteraction(def, core, st, objectId, 'use', itemId))
            actions.push({ type: 'interact', objectId, verb: 'use', itemId });
        }
      }
      for (let x = 0; x < core.items.length; x++)
        for (let y = x + 1; y < core.items.length; y++) {
          const c = combinationFor(def, core, st, core.items[x], core.items[y]);
          if (c) actions.push({ type: 'combine', a: c.a, b: c.b });
        }
      for (const puzzleId of reachablePuzzles) {
        const puzzle = def.puzzles.find((p) => p.id === puzzleId);
        if (puzzle && (st.puzzles[puzzleId]?.hints ?? 0) < (puzzle.hints?.length ?? 0))
          actions.push({ type: 'hint', puzzleId });
      }
      if (healAmount(core, view) !== null) actions.push({ type: 'useHealCard' });
      return actions;
    },

    applyAction: (
      def,
      core0,
      st0,
      action,
      rng0: RngState,
      view: BookView,
    ): StepResult<ExplorationState> => {
      const w: Working = { core: core0, st: st0, events: [] };
      let rng = rng0;
      const available = explorationEngine.getActions(def, core0, st0, view);
      const key = (x: ExplorationAction) =>
        `${x.type}|${'objectId' in x ? x.objectId : ''}|${'puzzleId' in x ? x.puzzleId : ''}`;
      const listed = (a: ExplorationAction) => available.some((x) => key(x) === key(a));

      switch (action.type) {
        case 'move': {
          const exit = locationOf(def, st0.locationId).exits.find(
            (e) => e.id === action.exitId && holds(def, core0, st0, e.visible),
          );
          if (!exit) throw new Error(`A(z) „${action.exitId}" kijárat nem érhető el.`);
          if (!holds(def, core0, st0, exit.enabled)) {
            message(w, exit.lockedText!);
            break;
          }
          advanceClock(w, exit.cost?.minutes ?? 0);
          runEffects(def, w, exit.effects);
          if (!w.exit) w.st = visit(w.st, exit.to);
          break;
        }
        case 'interact': {
          const objectId = action.objectId;
          if (!visibleObjectIds(def, core0, st0).includes(objectId))
            throw new Error(`A(z) „${objectId}" objektum innen nem érhető el.`);
          const interaction = findInteraction(
            def,
            core0,
            st0,
            objectId,
            action.verb,
            action.itemId,
          );
          if (!interaction) {
            if (action.verb === 'examine') {
              const o = objectOf(def, objectId);
              message(w, o.states.find((s) => s.id === objectState(def, st0, objectId))!.text);
            } else if (action.verb === 'use') message(w, T.wrongItem);
            else
              throw new Error(
                `A(z) „${action.verb}" ige most nem végezhető el a(z) „${objectId}" objektumon.`,
              );
            break;
          }
          if (action.verb === 'input') throw new Error('Az input igét az input akció végzi.');
          advanceClock(w, interaction.cost?.minutes ?? 0);
          let outcome: { text?: Localized; effects?: ExploreEffect[]; setState?: string };
          if (interaction.check) {
            const legacy = coreToLegacy(w.core, 'explore');
            const hero = legacy.customHero ?? view.heroes.find((h) => h.id === legacy.heroId);
            if (!hero) throw new Error(`Ismeretlen hős: „${legacy.heroId}".`);
            const res = performCheck({
              state: legacy,
              hero,
              items: view.items,
              stat: interaction.check.stat,
              choiceId: `${objectId}.${interaction.id}`,
              rng,
              useCard: action.useCard,
            });
            rng = res.rng;
            w.core = legacyToCore(w.core, res.state);
            w.events.push({ type: 'check', result: res.checkResult });
            outcome = res.checkResult.success ? interaction.success! : interaction.failure!;
          } else {
            outcome = interaction;
          }
          if (outcome.text) message(w, outcome.text);
          runEffects(def, w, outcome.effects);
          if (outcome.setState) w.st = setObject(def, w.st, objectId, outcome.setState);
          if (interaction.once)
            w.st = { ...w.st, used: sortedUnique([...w.st.used, `${objectId}.${interaction.id}`]) };
          break;
        }
        case 'combine': {
          const c = combinationFor(def, core0, st0, action.a, action.b);
          if (!c || !core0.items.includes(action.a) || !core0.items.includes(action.b)) {
            message(w, T.noCombo);
            break;
          }
          const consume = c.consume ?? [c.a, c.b];
          const before = w.core;
          w.core = {
            ...w.core,
            items: [
              ...w.core.items.filter((i) => !consume.includes(i)),
              ...c.gives.filter((g) => !w.core.items.includes(g) || consume.includes(g)),
            ],
          };
          w.events.push(...coreDiffEvents(before, w.core));
          message(w, c.text);
          runEffects(def, w, c.effects);
          break;
        }
        case 'input': {
          if (!listed(action))
            throw new Error(`A(z) „${action.puzzleId}" feladvány most nem érhető el.`);
          if (action.value === undefined) throw new Error('A feladványhoz bevitel (value) kell.');
          const puzzle = def.puzzles.find((p) => p.id === action.puzzleId)!;
          const progress = st0.puzzles[puzzle.id] ?? { attempts: 0, hints: 0, solved: false };
          const correct = isCorrectAnswer(puzzle, action.value);
          const next = { ...progress, attempts: progress.attempts + 1, solved: correct };
          w.st = { ...w.st, puzzles: { ...w.st.puzzles, [puzzle.id]: next } };
          w.events.push({ type: 'puzzleAttempt', puzzleId: puzzle.id, correct });
          const outcome = correct ? puzzle.onSolve : puzzle.onFail;
          if (outcome) {
            message(w, outcome.text);
            runEffects(def, w, outcome.effects);
            if (outcome.setState) w.st = setObject(def, w.st, action.objectId, outcome.setState);
          }
          break;
        }
        case 'useHealCard': {
          const amount = healAmount(core0, view);
          if (amount === null) throw new Error('A gyógyító kártya most nem használható.');
          w.core = {
            ...applyEffect(w.core, { type: 'changeStat', stat: 'eletero', delta: amount }),
            cardUsed: true,
          };
          w.events.push(...coreDiffEvents(core0, w.core));
          break;
        }
        case 'hint': {
          if (!listed(action))
            throw new Error(`A(z) „${action.puzzleId}" feladványhoz most nem kérhető súgó.`);
          const puzzle = def.puzzles.find((p) => p.id === action.puzzleId)!;
          const progress = st0.puzzles[puzzle.id] ?? { attempts: 0, hints: 0, solved: false };
          message(w, puzzle.hints![progress.hints]);
          w.st = {
            ...w.st,
            puzzles: { ...w.st.puzzles, [puzzle.id]: { ...progress, hints: progress.hints + 1 } },
          };
          advanceClock(w, puzzle.hintCost?.minutes ?? 0);
          break;
        }
      }
      return {
        core: w.core,
        state: w.st,
        rng,
        events: w.events,
        ...(w.exit ? { exit: w.exit } : {}),
      };
    },

    describe: (def, st) => {
      const title = locationOf(def, st.locationId).title.hu;
      return { title, place: title };
    },
    routeId: (st) => st.locationId,
  };
