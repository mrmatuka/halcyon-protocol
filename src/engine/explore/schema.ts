import { z } from 'zod';
import {
  checkStatSchema,
  effectSchema,
  idSchema,
  statSchema,
  type Condition,
  type Effect,
} from '../schema';

/** Exploration fejezet tartalomformátuma (docs/exploration-spec.md 2. pont). */

const text = z.string().min(1);
export const localizedSchema = z.strictObject({ hu: text, en: text.optional() });
export type Localized = z.infer<typeof localizedSchema>;

const percent = z.number().min(0).max(100);

export const shapeSchema = z.union([
  z
    .strictObject({
      type: z.literal('rect'),
      x: percent,
      y: percent,
      w: z.number().positive(),
      h: z.number().positive(),
    })
    .refine((r) => r.x + r.w <= 100 && r.y + r.h <= 100, 'A téglalap kilóg a képből'),
  z.strictObject({
    type: z.literal('poly'),
    points: z
      .array(z.tuple([percent, percent]))
      .min(3)
      .max(32),
  }),
]);
export type Shape = z.infer<typeof shapeSchema>;

// ---------- Feltételek és hatások (közös mag + exploration kiegészítések) ----------

type ExploreLeaf =
  | { type: 'objectState'; object: string; state: string }
  | { type: 'atLocation'; location: string }
  | { type: 'visitedLocation'; location: string }
  | { type: 'puzzleSolved'; puzzle: string };

export type ExploreCondition =
  | Exclude<Condition, { type: 'all' | 'any' | 'not' }>
  | ExploreLeaf
  | { type: 'all'; conditions: ExploreCondition[] }
  | { type: 'any'; conditions: ExploreCondition[] }
  | { type: 'not'; condition: ExploreCondition };

const counterInt = z.number().int();

export const conditionSchema: z.ZodType<ExploreCondition> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('hero'), heroId: idSchema }),
    z.strictObject({ type: z.literal('hasItem'), itemId: idSchema }),
    z.strictObject({ type: z.literal('flag'), flag: idSchema, value: z.boolean().optional() }),
    z.strictObject({
      type: z.literal('statAtLeast'),
      stat: statSchema,
      value: z.number().int().min(0),
    }),
    z.strictObject({ type: z.literal('counterAtLeast'), counter: idSchema, value: counterInt }),
    z.strictObject({ type: z.literal('counterBelow'), counter: idSchema, value: counterInt }),
    z.strictObject({ type: z.literal('hasClue'), clueId: idSchema }),
    z.strictObject({ type: z.literal('clockBefore'), time: z.number().int().min(0) }),
    z.strictObject({ type: z.literal('objectState'), object: idSchema, state: idSchema }),
    z.strictObject({ type: z.literal('atLocation'), location: idSchema }),
    z.strictObject({ type: z.literal('visitedLocation'), location: idSchema }),
    z.strictObject({ type: z.literal('puzzleSolved'), puzzle: idSchema }),
    z.strictObject({ type: z.literal('all'), conditions: z.array(conditionSchema).min(1) }),
    z.strictObject({ type: z.literal('any'), conditions: z.array(conditionSchema).min(1) }),
    z.strictObject({ type: z.literal('not'), condition: conditionSchema }),
  ]),
) as z.ZodType<ExploreCondition>;

export type ExploreEffect =
  | Effect
  | { type: 'setObjectState'; object: string; state: string }
  | { type: 'moveTo'; location: string }
  | { type: 'revealLocation'; location: string }
  | { type: 'advanceClock'; minutes: number }
  | { type: 'goToChapter'; chapterId: string; entry?: string };

export const exploreEffectSchema: z.ZodType<ExploreEffect> = z.union([
  effectSchema,
  z.strictObject({ type: z.literal('setObjectState'), object: idSchema, state: idSchema }),
  z.strictObject({ type: z.literal('moveTo'), location: idSchema }),
  z.strictObject({ type: z.literal('revealLocation'), location: idSchema }),
  z.strictObject({ type: z.literal('advanceClock'), minutes: z.number().int().positive() }),
  z.strictObject({
    type: z.literal('goToChapter'),
    chapterId: idSchema,
    entry: idSchema.optional(),
  }),
]);

const effects = z.array(exploreEffectSchema);
const cost = z.strictObject({ minutes: z.number().int().positive() });

// ---------- Tartalom ----------

export const VERBS = ['examine', 'take', 'open', 'use', 'input', 'push'] as const;
export type Verb = (typeof VERBS)[number];

const outcomeSchema = z.strictObject({
  text: localizedSchema,
  effects: effects.optional(),
  setState: idSchema.optional(),
});
export type Outcome = z.infer<typeof outcomeSchema>;

export const interactionSchema = z
  .strictObject({
    id: idSchema,
    verb: z.enum(VERBS),
    item: idSchema.optional(),
    puzzle: idSchema.optional(),
    state: z.union([idSchema, z.array(idSchema).min(1)]).optional(),
    when: conditionSchema.optional(),
    text: localizedSchema.optional(),
    effects: effects.optional(),
    setState: idSchema.optional(),
    once: z.boolean().optional(),
    cost: cost.optional(),
    check: z.strictObject({ stat: checkStatSchema }).optional(),
    success: outcomeSchema.optional(),
    failure: outcomeSchema.optional(),
  })
  .superRefine((i, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message });
    if (i.verb === 'use' && !i.item) issue('A „use” igéhez item kell');
    if (i.verb === 'input' && !i.puzzle) issue('Az „input” igéhez puzzle kell');
    if (i.verb !== 'use' && i.item) issue('Item csak „use” igénél adható meg');
    if (i.verb !== 'input' && i.puzzle) issue('Puzzle csak „input” igénél adható meg');
    if (i.check) {
      if (!i.success || !i.failure) issue('A próbához success és failure kimenet kell');
      if (i.text || i.effects || i.setState)
        issue('Próbánál a text/effects/setState a kimenetekben van');
    } else {
      if (i.success || i.failure) issue('A success/failure csak próbánál (check) adható meg');
      if (!i.text && i.verb !== 'input') issue('A text kötelező');
    }
  });
export type Interaction = z.infer<typeof interactionSchema>;

export const objectSchema = z
  .strictObject({
    id: idSchema,
    name: localizedSchema,
    initial: idSchema,
    states: z.array(z.strictObject({ id: idSchema, text: localizedSchema })).min(1),
    interactions: z.array(interactionSchema),
    hotspotless: z.boolean().optional(),
  })
  .superRefine((o, ctx) => {
    if (!o.states.some((s) => s.id === o.initial))
      ctx.addIssue({
        code: 'custom',
        message: 'A kezdőállapot nem szerepel az állapotok között',
        path: ['initial'],
      });
  });
export type ExploreObject = z.infer<typeof objectSchema>;

export const exitSchema = z
  .strictObject({
    id: idSchema,
    label: localizedSchema,
    to: idSchema,
    area: shapeSchema,
    visible: conditionSchema.optional(),
    enabled: conditionSchema.optional(),
    lockedText: localizedSchema.optional(),
    cost: cost.optional(),
    effects: effects.optional(),
  })
  .refine((e) => !e.enabled || e.lockedText, {
    message: 'Az enabled mellé lockedText kell',
    path: ['lockedText'],
  });
export type Exit = z.infer<typeof exitSchema>;

export const hotspotSchema = z.strictObject({
  id: idSchema,
  object: idSchema,
  area: shapeSchema,
  visible: conditionSchema.optional(),
  /**
   * Állapotfüggő tárgykép a terület dobozában (nyitott fiók, eltűnt kulcs). Kulcs: az objektum állapota vagy
   * `default`. Hiányzó kép esetén a háttérkép látszik.
   */
  sprites: z.record(z.string().regex(/^[a-z][a-z0-9_]*$/), z.string().min(1)).optional(),
});

export const locationSchema = z.strictObject({
  id: idSchema,
  title: localizedSchema,
  image: z.string().min(1),
  imageVariants: z
    .array(z.strictObject({ when: conditionSchema, image: z.string().min(1) }))
    .optional(),
  map: z.strictObject({ x: percent, y: percent }).optional(),
  exits: z.array(exitSchema),
  hotspots: z.array(hotspotSchema),
});
export type Location = z.infer<typeof locationSchema>;

export const combinationSchema = z.strictObject({
  id: idSchema,
  a: idSchema,
  b: idSchema,
  consume: z.array(idSchema).optional(),
  gives: z.array(idSchema).min(1),
  text: localizedSchema,
  when: conditionSchema.optional(),
  at: z.array(idSchema).min(1).optional(),
  effects: effects.optional(),
});
export type Combination = z.infer<typeof combinationSchema>;

export const puzzleSchema = z
  .strictObject({
    id: idSchema,
    kind: z.enum(['digits', 'text', 'sequence']),
    length: z.number().int().positive().optional(),
    symbols: z.array(z.strictObject({ id: idSchema, label: localizedSchema })).optional(),
    title: localizedSchema.optional(),
    prompt: localizedSchema,
    salt: z.string().regex(/^[0-9a-f]{32,}$/, 'A salt legalább 16 bájtnyi kisbetűs hex'),
    hashes: z.array(z.string().regex(/^[0-9a-f]{64}$/)).min(1),
    hints: z.array(localizedSchema).optional(),
    hintCost: cost.optional(),
    onSolve: outcomeSchema,
    onFail: outcomeSchema.optional(),
  })
  .superRefine((p, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message });
    if (p.kind === 'digits' && !p.length) issue('A digits feladványhoz length kell');
    if (p.kind === 'sequence') {
      if (!p.length || !p.symbols) issue('A sequence feladványhoz length és symbols kell');
      else if (p.symbols.length < p.length) issue('A symbols rövidebb, mint a length');
    }
  });
export type Puzzle = z.infer<typeof puzzleSchema>;

/** Az exploration fejezet mezői (a `town` motor ezt bővíti). */
export const explorationFields = {
  start: idSchema,
  highlight: z.enum(['button', 'always', 'off']).optional(),
  map: z.boolean().optional(),
  locations: z.array(locationSchema).min(1),
  objects: z.array(objectSchema),
  combinations: z.array(combinationSchema),
  puzzles: z.array(puzzleSchema),
};

export const startExists = (
  d: { start: string; locations: { id: string }[] },
  ctx: z.RefinementCtx,
) => {
  if (!d.locations.some((l) => l.id === d.start))
    ctx.addIssue({ code: 'custom', message: 'A kezdő helyszín nem létezik', path: ['start'] });
};

export const explorationSchema = z.strictObject(explorationFields).superRefine(startExists);
export type ExplorationDef = z.infer<typeof explorationSchema>;
