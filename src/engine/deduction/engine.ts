import { z } from 'zod';
import { isHashedAnswer } from '../core/answers';
import { evaluateCondition } from '../core/conditions';
import { findStatement, visibleStatements, visibleTopics } from '../core/dialogue';
import { applyEffect } from '../core/effects';
import type { RngState } from '../core/rng';
import type { ChapterEngine, ChapterExit, EngineEvent, StepResult } from '../host/types';
import { idSchema, type Condition } from '../schema';
import type { CoreState } from '../state/gameStateV2';
import {
  deductionSchema,
  type DeductionCondition,
  type DeductionDef,
  type DeductionEffect,
  type DeductionPerson,
  type Localized,
  type Verdict,
} from './schema';
import { validateDeduction } from './validate';

export const DEDUCTION_ENGINE_VERSION = 1;

export interface DeductionState {
  /** Elhangzott állítások. */
  heard: string[];
  /** Kikérdezett témák `személy.téma` alakban (csak napló; a téma újra kérdezhető, ha van új állítása). */
  asked: string[];
  contradictions: string[];
  syntheses: string[];
  /** Ügytábla: kérdés → kiválasztott opció. */
  answers: Record<string, string>;
  /** Csak a kezdőértéktől eltérő bizalom. */
  trust: Record<string, number>;
  /** Hallgat eddig (abszolút perc). */
  sulkUntil: Record<string, number>;
  hintsUsed: string[];
  /** Vádemelés eredménye (helyes válaszok száma, verdikt). */
  accused: { correct: number; verdict: string } | null;
}

export type DeductionAction =
  | { type: 'ask'; person: string; topic: string }
  | { type: 'confront'; statement: string; evidence: string }
  | { type: 'synthesize'; a: string; b: string }
  | { type: 'setAnswer'; question: string; option: string | null }
  /** `answers`: a tábla kitöltése és a vádemelés egy lépésben (megoldó, végigjátszás). */
  | { type: 'accuse'; answers?: Record<string, string> }
  | { type: 'goTo'; location: string }
  | { type: 'hint' };

const stateSchema = z.strictObject({
  heard: z.array(idSchema),
  asked: z.array(z.string()),
  contradictions: z.array(idSchema),
  syntheses: z.array(idSchema),
  answers: z.record(idSchema, idSchema),
  trust: z.record(idSchema, z.number().int()),
  sulkUntil: z.record(idSchema, z.number().int()),
  hintsUsed: z.array(idSchema),
  accused: z.strictObject({ correct: z.number().int().min(0), verdict: idSchema }).nullable(),
});

export const DEFAULT_COSTS = {
  ask: 15,
  confront: 15,
  wrongConfront: 20,
  synthesize: 10,
  wrongSynthesis: 10,
  hint: 30,
  sulk: 120,
} as const;
const DEFAULT_TRUST = 3;

const T = {
  wrongConfront: {
    hu: 'Nem hat. A tekintete elárulja, hogy ezzel nem ott ütöttél, ahol kellett volna.',
    en: 'It falls flat. The look you get says you struck in the wrong place.',
  },
  wrongSynthesis: {
    hu: 'Hosszan nézed a kettőt egymás mellett, de nem áll össze belőlük semmi.',
    en: 'You study the two side by side for a long while, but nothing comes of it.',
  },
  sulks: {
    hu: 'Elege lett belőled. Egy ideig egy szót sem szól hozzád.',
    en: 'They have had enough of you. They will not say a word to you for a while.',
  },
  noHint: { hu: 'Most nincs ötleted, merre tovább.', en: 'You have no idea where to go next.' },
};

const sortedUnique = (a: readonly string[]) => [...new Set(a)].sort();
const costs = (def: DeductionDef) => ({ ...DEFAULT_COSTS, ...def.costs });

// ---------- Lekérdezések ----------

export function holds(
  core: CoreState,
  st: DeductionState,
  cond: DeductionCondition | undefined,
): boolean {
  if (!cond) return true;
  switch (cond.type) {
    case 'heard':
      return st.heard.includes(cond.statement);
    case 'asked':
      return st.asked.includes(`${cond.person}.${cond.topic}`);
    case 'contradictionFound':
      return st.contradictions.includes(cond.contradiction);
    case 'synthesized':
      return st.syntheses.includes(cond.synthesis);
    case 'all':
      return cond.conditions.every((c) => holds(core, st, c));
    case 'any':
      return cond.conditions.some((c) => holds(core, st, c));
    case 'not':
      return !holds(core, st, cond.condition);
    default:
      return evaluateCondition(cond as Condition, core);
  }
}

const personOf = (def: DeductionDef, id: string) => {
  const p = def.persons.find((x) => x.id === id);
  if (!p) throw new Error(`Ismeretlen személy: „${id}".`);
  return p;
};

export const trustOf = (person: DeductionPerson, st: DeductionState) =>
  st.trust[person.id] ?? person.trust ?? DEFAULT_TRUST;

/** Beszélhető-e most (jelen van és nem hallgat). */
export function available(core: CoreState, st: DeductionState, person: DeductionPerson): boolean {
  if (!holds(core, st, person.present)) return false;
  const until = st.sulkUntil[person.id];
  return until === undefined || (core.clock ?? 0) >= until;
}

/** Az elhangzott és ezután elhangozható állítások egy témában. */
const pending = (core: CoreState, st: DeductionState, topic: DeductionPerson['topics'][number]) =>
  visibleStatements(topic, (c) => holds(core, st, c)).filter((s) => !st.heard.includes(s.id));

/** A birtokolt bizonyítékok (a mag nyomai közül azok, amelyek ennek a fejezetnek bizonyítékai). */
export const ownedEvidence = (def: DeductionDef, core: CoreState) =>
  def.evidence.filter((e) => core.clues.includes(e.id)).map((e) => e.id);

const synthesisFor = (def: DeductionDef, a: string, b: string) =>
  def.syntheses.find((s) => (s.a === a && s.b === b) || (s.a === b && s.b === a));

// ---------- Hatások ----------

interface Working {
  core: CoreState;
  st: DeductionState;
  events: EngineEvent[];
  exit?: ChapterExit;
}

function advanceClock(w: Working, minutes: number) {
  if (w.core.clock === undefined || minutes <= 0) return;
  const from = w.core.clock;
  w.core = { ...w.core, clock: from + minutes };
  w.events.push({ type: 'clock', from, to: from + minutes });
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

function runEffects(w: Working, effects: readonly DeductionEffect[] | undefined) {
  for (const e of effects ?? []) {
    if (e.type === 'advanceClock') advanceClock(w, e.minutes);
    else {
      const before = w.core;
      w.core = applyEffect(w.core, e);
      w.events.push(...coreDiffEvents(before, w.core));
    }
  }
}

const message = (w: Working, text: Localized) => w.events.push({ type: 'message', text });

function hear(w: Working, def: DeductionDef, statementId: string) {
  if (w.st.heard.includes(statementId)) return;
  const found = findStatement(def.persons, statementId);
  if (!found) throw new Error(`Ismeretlen állítás: „${statementId}".`);
  w.st = { ...w.st, heard: [...w.st.heard, statementId] };
  message(w, found.statement.text);
  runEffects(w, found.statement.effects);
}

/** Helyes-e egy táblaválasz (a rejtett megoldás alapján). */
export function isCorrect(def: DeductionDef, questionId: string, optionId: string | undefined) {
  const q = def.board.questions.find((x) => x.id === questionId);
  if (!q || optionId === undefined) return false;
  return isHashedAnswer(def.board.salt, q.id, optionId, q.solution);
}

/** Az első illeszkedő verdikt (deklarációs sorrend). */
export function chooseVerdict(
  def: DeductionDef,
  answers: Record<string, string>,
): {
  verdict: Verdict;
  correct: number;
} {
  const right = def.board.questions.filter((q) => isCorrect(def, q.id, answers[q.id]));
  const correct = right.length;
  const verdict = def.verdicts.find(
    (v) =>
      (v.answers ?? []).every((a) => answers[a.question] === a.option) &&
      (v.correct ?? []).every((q) => right.some((r) => r.id === q)) &&
      (v.minCorrect === undefined || correct >= v.minCorrect) &&
      (v.maxCorrect === undefined || correct <= v.maxCorrect),
  )!;
  return { verdict, correct };
}

// ---------- Nézetmodell (a UI-nak; tiszta) ----------

export interface DeductionView {
  persons: Array<{
    id: string;
    name: Localized;
    role?: Localized;
    portrait?: string;
    available: boolean;
    absentText?: Localized;
    trust: number;
    topics: Array<{ id: string; label: Localized; fresh: boolean; cost: number }>;
    /** Az elhangzott állítások (témánként csoportosítva, elhangzási sorrendben). */
    heard: Array<{ id: string; topic: string; text: Localized; challenged: boolean }>;
  }>;
  evidence: Array<{
    id: string;
    title: Localized;
    text: Localized;
    category: string;
    image?: string;
  }>;
  /** Már elvégzett összevetések (a próbálkozás ezek ismétlésére felesleges). */
  syntheses: string[];
  locations: Array<{ id: string; label: Localized; cost: number }>;
  board: Array<{
    id: string;
    prompt: Localized;
    options: Array<{ id: string; label: Localized }>;
    answer?: string;
  }>;
  canAccuse: boolean;
  canHint: boolean;
  hintsUsed: number;
  accused: DeductionState['accused'];
}

export function deductionView(
  def: DeductionDef,
  core: CoreState,
  st: DeductionState,
): DeductionView {
  const c = costs(def);
  const challenged = new Set(
    def.contradictions.filter((x) => st.contradictions.includes(x.id)).map((x) => x.statement),
  );
  const order = new Map(st.heard.map((id, i) => [id, i]));
  return {
    persons: def.persons.map((p) => {
      const here = available(core, st, p);
      const heard = p.topics
        .flatMap((t) =>
          t.statements
            .filter((s) => order.has(s.id))
            .map((s) => ({
              id: s.id,
              topic: t.id,
              text: s.text,
              challenged: challenged.has(s.id),
            })),
        )
        .sort((a, b) => order.get(a.id)! - order.get(b.id)!);
      return {
        id: p.id,
        name: p.name,
        ...(p.role ? { role: p.role } : {}),
        ...(p.portrait ? { portrait: p.portrait } : {}),
        available: here,
        ...(!here && p.absentText ? { absentText: p.absentText } : {}),
        trust: trustOf(p, st),
        topics: visibleTopics(p, (x) => holds(core, st, x)).map((t) => ({
          id: t.id,
          label: t.label,
          fresh: pending(core, st, t).length > 0,
          cost: t.cost?.minutes ?? c.ask,
        })),
        heard,
      };
    }),
    evidence: def.evidence
      .filter((e) => core.clues.includes(e.id))
      .map((e) => ({
        id: e.id,
        title: e.title,
        text: e.text,
        category: e.category,
        ...(e.image ? { image: e.image } : {}),
      })),
    syntheses: [...st.syntheses],
    locations: (def.locations ?? [])
      .filter((l) => holds(core, st, l.visible))
      .map((l) => ({ id: l.id, label: l.label, cost: l.cost?.minutes ?? 0 })),
    board: def.board.questions.map((q) => ({
      id: q.id,
      prompt: q.prompt,
      options: q.options,
      ...(st.answers[q.id] ? { answer: st.answers[q.id] } : {}),
    })),
    canAccuse: st.accused === null && def.board.questions.every((q) => st.answers[q.id]),
    canHint: nextHint(def, core, st) !== undefined,
    hintsUsed: st.hintsUsed.length,
    accused: st.accused,
  };
}

const nextHint = (def: DeductionDef, core: CoreState, st: DeductionState) =>
  (def.hints ?? []).find((h) => !st.hintsUsed.includes(h.id) && holds(core, st, h.when));

// ---------- A motor ----------

const emptyState = (): DeductionState => ({
  heard: [],
  asked: [],
  contradictions: [],
  syntheses: [],
  answers: {},
  trust: {},
  sulkUntil: {},
  hintsUsed: [],
  accused: null,
});

export const deductionEngine: ChapterEngine<DeductionDef, DeductionState, DeductionAction> = {
  id: 'deduction',
  version: DEDUCTION_ENGINE_VERSION,

  parseDefinition: (raw) => deductionSchema.parse(raw),
  parseState: (raw, savedVersion) => {
    if (savedVersion !== DEDUCTION_ENGINE_VERSION)
      throw new Error(`Nem támogatott deduction állapotverzió: ${savedVersion}.`);
    return stateSchema.parse(raw);
  },
  validate: (def, book) =>
    validateDeduction(def, {
      itemIds: book.items.map((i) => i.id),
      chapterIds: book.chapterIds,
      hasClock: book.hasClock ?? true,
    }).errors,

  enter: (def, ctx, saved) => {
    let core = ctx.core;
    if (ctx.entry !== undefined) {
      const day = def.days?.find((d) => d.id === ctx.entry);
      if (!day) throw new Error(`Ismeretlen belépési pont (nap): „${ctx.entry}".`);
      if (core.clock !== undefined && core.clock < day.start) core = { ...core, clock: day.start };
    }
    return { state: saved ?? emptyState(), core };
  },

  getActions: (def, core, st) => {
    if (st.accused) return [];
    const actions: DeductionAction[] = [];
    for (const p of def.persons) {
      if (!available(core, st, p)) continue;
      for (const t of visibleTopics(p, (c) => holds(core, st, c)))
        if (pending(core, st, t).length > 0)
          actions.push({ type: 'ask', person: p.id, topic: t.id });
    }
    const owned = ownedEvidence(def, core);
    // Csak a termékeny szembesítések és összevetések (a megoldónak); a UI bármely párt elküldheti.
    for (const x of def.contradictions) {
      if (st.contradictions.includes(x.id)) continue;
      if (!st.heard.includes(x.statement) || !owned.includes(x.evidence)) continue;
      const found = findStatement(def.persons, x.statement);
      if (found && available(core, st, found.person))
        actions.push({ type: 'confront', statement: x.statement, evidence: x.evidence });
    }
    for (const s of def.syntheses)
      if (!st.syntheses.includes(s.id) && owned.includes(s.a) && owned.includes(s.b))
        actions.push({ type: 'synthesize', a: s.a, b: s.b });
    for (const l of def.locations ?? [])
      if (holds(core, st, l.visible)) actions.push({ type: 'goTo', location: l.id });
    if (nextHint(def, core, st)) actions.push({ type: 'hint' });
    if (def.board.questions.every((q) => st.answers[q.id])) actions.push({ type: 'accuse' });
    return actions;
  },

  applyAction: (def, core0, st0, action, rng: RngState): StepResult<DeductionState> => {
    const w: Working = { core: core0, st: st0, events: [] };
    const c = costs(def);
    if (st0.accused) throw new Error('Az ügy már lezárult.');
    switch (action.type) {
      case 'ask': {
        const person = personOf(def, action.person);
        if (!available(core0, st0, person)) {
          message(w, person.absentText ?? T.sulks);
          break;
        }
        const topic = visibleTopics(person, (x) => holds(core0, st0, x)).find(
          (t) => t.id === action.topic,
        );
        if (!topic) throw new Error(`A(z) „${action.topic}" téma most nem kérdezhető.`);
        advanceClock(w, topic.cost?.minutes ?? c.ask);
        const key = `${person.id}.${topic.id}`;
        if (!w.st.asked.includes(key)) w.st = { ...w.st, asked: [...w.st.asked, key] };
        // Egymás után: egy állítás hatása (pl. flag) újabbat tehet láthatóvá ugyanebben a témában.
        for (;;) {
          const next = pending(w.core, w.st, topic)[0];
          if (!next) break;
          hear(w, def, next.id);
        }
        break;
      }
      case 'confront': {
        if (!st0.heard.includes(action.statement))
          throw new Error(`A(z) „${action.statement}" állítás még nem hangzott el.`);
        if (!ownedEvidence(def, core0).includes(action.evidence))
          throw new Error(`A(z) „${action.evidence}" bizonyíték nincs a birtokodban.`);
        const { person } = findStatement(def.persons, action.statement)!;
        if (!available(core0, st0, person)) {
          message(w, person.absentText ?? T.sulks);
          break;
        }
        const hit = def.contradictions.find(
          (x) =>
            x.statement === action.statement &&
            x.evidence === action.evidence &&
            !st0.contradictions.includes(x.id),
        );
        if (hit) {
          advanceClock(w, c.confront);
          w.st = { ...w.st, contradictions: [...w.st.contradictions, hit.id] };
          message(w, hit.text);
          runEffects(w, hit.effects);
          // Csak a most látható állítások hangzanak el (pl. az elégett levelet már nem adhatja oda).
          for (const id of hit.reveals ?? []) {
            const found = findStatement(def.persons, id);
            if (found && holds(w.core, w.st, found.statement.visible)) hear(w, def, id);
          }
        } else {
          advanceClock(w, c.wrongConfront);
          message(w, T.wrongConfront);
          const trust = trustOf(person, st0) - 1;
          if (trust <= 0) {
            message(w, T.sulks);
            w.st = {
              ...w.st,
              trust: { ...w.st.trust, [person.id]: 1 },
              sulkUntil: { ...w.st.sulkUntil, [person.id]: (w.core.clock ?? 0) + c.sulk },
            };
          } else w.st = { ...w.st, trust: { ...w.st.trust, [person.id]: trust } };
        }
        break;
      }
      case 'synthesize': {
        const owned = ownedEvidence(def, core0);
        if (!owned.includes(action.a) || !owned.includes(action.b) || action.a === action.b)
          throw new Error('Csak két különböző, birtokolt bizonyíték vethető össze.');
        const s = synthesisFor(def, action.a, action.b);
        if (s && !st0.syntheses.includes(s.id)) {
          advanceClock(w, c.synthesize);
          w.st = { ...w.st, syntheses: sortedUnique([...w.st.syntheses, s.id]) };
          message(w, s.text);
          if (s.gives) runEffects(w, [{ type: 'addClue', clueId: s.gives }]);
          runEffects(w, s.effects);
        } else {
          advanceClock(w, c.wrongSynthesis);
          message(w, T.wrongSynthesis);
        }
        break;
      }
      case 'setAnswer': {
        const q = def.board.questions.find((x) => x.id === action.question);
        if (!q) throw new Error(`Ismeretlen kérdés: „${action.question}".`);
        const answers = { ...st0.answers };
        if (action.option === null) delete answers[q.id];
        else {
          if (!q.options.some((o) => o.id === action.option))
            throw new Error(`Ismeretlen válasz: „${action.option}".`);
          answers[q.id] = action.option;
        }
        w.st = { ...w.st, answers };
        break;
      }
      case 'accuse': {
        const answers = { ...st0.answers, ...action.answers };
        for (const [qid, opt] of Object.entries(action.answers ?? {})) {
          const q = def.board.questions.find((x) => x.id === qid);
          if (!q || !q.options.some((o) => o.id === opt))
            throw new Error(`Ismeretlen kérdés vagy válasz: „${qid}.${opt}".`);
        }
        if (!def.board.questions.every((q) => answers[q.id]))
          throw new Error('Vádemelés előtt minden kérdésre válaszolni kell.');
        const { verdict, correct } = chooseVerdict(def, answers);
        w.st = { ...w.st, answers, accused: { correct, verdict: verdict.id } };
        message(w, verdict.text);
        runEffects(w, verdict.effects);
        w.exit =
          verdict.exit.type === 'ending'
            ? { kind: 'ending', endingId: verdict.exit.endingId }
            : {
                kind: 'goToChapter',
                chapterId: verdict.exit.chapterId,
                ...(verdict.exit.entry ? { entry: verdict.exit.entry } : {}),
              };
        break;
      }
      case 'goTo': {
        const l = (def.locations ?? []).find(
          (x) => x.id === action.location && holds(core0, st0, x.visible),
        );
        if (!l) throw new Error(`A(z) „${action.location}" helyszín nem érhető el.`);
        advanceClock(w, l.cost?.minutes ?? 0);
        w.exit = {
          kind: 'goToChapter',
          chapterId: l.chapter,
          ...(l.entry ? { entry: l.entry } : {}),
        };
        break;
      }
      case 'hint': {
        const h = nextHint(def, core0, st0);
        if (!h) {
          message(w, T.noHint);
          break;
        }
        advanceClock(w, c.hint);
        w.st = { ...w.st, hintsUsed: [...w.st.hintsUsed, h.id] };
        message(w, h.text);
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
    const title = def.title?.hu ?? 'Nyomozás';
    return { title, place: st.accused ? `${title} – vádemelés` : title };
  },
  routeId: (st) => (st.accused ? 'vademeles' : 'nyomozas'),
};
