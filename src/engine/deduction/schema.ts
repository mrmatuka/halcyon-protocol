import { z } from 'zod';
import { dialogueSchemas, dialogueTextSchema } from '../core/dialogue';
import { effectSchema, idSchema, statSchema, type Condition, type Effect } from '../schema';

/** Nyomozás (`deduction`) fejezet tartalomformátuma (docs/deduction-spec.md). */

export const localizedSchema = dialogueTextSchema;
export type Localized = z.infer<typeof localizedSchema>;

// ---------- Feltételek és hatások ----------

type DeductionLeaf =
  | { type: 'heard'; statement: string }
  | { type: 'asked'; person: string; topic: string }
  | { type: 'contradictionFound'; contradiction: string }
  | { type: 'synthesized'; synthesis: string };

export type DeductionCondition =
  | Exclude<Condition, { type: 'all' | 'any' | 'not' }>
  | DeductionLeaf
  | { type: 'all'; conditions: DeductionCondition[] }
  | { type: 'any'; conditions: DeductionCondition[] }
  | { type: 'not'; condition: DeductionCondition };

const counterInt = z.number().int();

export const conditionSchema: z.ZodType<DeductionCondition> = z.lazy(() =>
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
    z.strictObject({ type: z.literal('heard'), statement: idSchema }),
    z.strictObject({ type: z.literal('asked'), person: idSchema, topic: idSchema }),
    z.strictObject({ type: z.literal('contradictionFound'), contradiction: idSchema }),
    z.strictObject({ type: z.literal('synthesized'), synthesis: idSchema }),
    z.strictObject({ type: z.literal('all'), conditions: z.array(conditionSchema).min(1) }),
    z.strictObject({ type: z.literal('any'), conditions: z.array(conditionSchema).min(1) }),
    z.strictObject({ type: z.literal('not'), condition: conditionSchema }),
  ]),
) as z.ZodType<DeductionCondition>;

export type DeductionEffect = Effect | { type: 'advanceClock'; minutes: number };

export const deductionEffectSchema: z.ZodType<DeductionEffect> = z.union([
  effectSchema,
  z.strictObject({ type: z.literal('advanceClock'), minutes: z.number().int().positive() }),
]);

const effects = z.array(deductionEffectSchema);
const minutes = z.number().int().min(0);

const dialogue = dialogueSchemas(conditionSchema, deductionEffectSchema);

// ---------- Tartalom ----------

export const EVIDENCE_CATEGORIES = ['object', 'document', 'testimony', 'observation'] as const;

export const evidenceSchema = z.strictObject({
  id: idSchema,
  title: localizedSchema,
  text: localizedSchema,
  category: z.enum(EVIDENCE_CATEGORIES),
  image: z.string().min(1).optional(),
});
export type Evidence = z.infer<typeof evidenceSchema>;

export const synthesisSchema = z
  .strictObject({
    id: idSchema,
    a: idSchema,
    b: idSchema,
    /** Az összevetésből született új bizonyíték (következtetés). */
    gives: idSchema.optional(),
    text: localizedSchema,
    effects: effects.optional(),
  })
  .refine((s) => s.a !== s.b, 'Egy bizonyíték önmagával nem vethető össze');
export type Synthesis = z.infer<typeof synthesisSchema>;

export const contradictionSchema = z.strictObject({
  id: idSchema,
  statement: idSchema,
  evidence: idSchema,
  /** A szembesítés jelenete (a kérdés és a válasz). */
  text: localizedSchema,
  /** A szembesítés után elhangzó (addig rejtett) állítások. */
  reveals: z.array(idSchema).optional(),
  effects: effects.optional(),
});
export type Contradiction = z.infer<typeof contradictionSchema>;

const exitSchema = z.union([
  z.strictObject({ type: z.literal('ending'), endingId: idSchema }),
  z.strictObject({
    type: z.literal('goToChapter'),
    chapterId: idSchema,
    entry: idSchema.optional(),
  }),
]);

export const locationLinkSchema = z.strictObject({
  id: idSchema,
  label: localizedSchema,
  chapter: idSchema,
  entry: idSchema.optional(),
  cost: z.strictObject({ minutes }).optional(),
  visible: conditionSchema.optional(),
});

export const questionSchema = z
  .strictObject({
    id: idSchema,
    prompt: localizedSchema,
    options: z
      .array(z.strictObject({ id: idSchema, label: localizedSchema }))
      .min(2)
      .max(16),
    /** `answerHash(board.salt, kérdés, opció)` a helyes opció(k)ra. */
    solution: z.array(z.string().regex(/^[0-9a-f]{64}$/)).min(1),
    /**
     * Igazságosság: alternatív bizonyítékutak (bizonyíték-, ellentmondás- vagy összevetés-azonosítók halmazai).
     * Szigorú módban legalább kettő kell, és páronként diszjunktak.
     */
    support: z.array(z.array(idSchema).min(1)).optional(),
  })
  .refine((q) => new Set(q.options.map((o) => o.id)).size === q.options.length, {
    message: 'A válaszlehetőségek azonosítói nem ismétlődhetnek',
  });
export type Question = z.infer<typeof questionSchema>;

export const verdictSchema = z.strictObject({
  id: idSchema,
  /** Kötelező válaszok (nyílt opcióazonosítóval, pl. a megvádolt személy). */
  answers: z.array(z.strictObject({ question: idSchema, option: idSchema })).optional(),
  /** Ezeknek a kérdéseknek helyesnek kell lenniük. */
  correct: z.array(idSchema).optional(),
  minCorrect: z.number().int().min(0).optional(),
  maxCorrect: z.number().int().min(0).optional(),
  text: localizedSchema,
  effects: effects.optional(),
  exit: exitSchema,
});
export type Verdict = z.infer<typeof verdictSchema>;

export const hintSchema = z.strictObject({
  id: idSchema,
  when: conditionSchema.optional(),
  text: localizedSchema,
});

export const daySchema = z.strictObject({
  id: idSchema,
  title: localizedSchema,
  /** A nap kezdete abszolút percben; ezzel a belépési ponttal (`#<id>`) az óra ide ugrik előre. */
  start: z.number().int().min(0),
});

export const deductionSchema = z
  .strictObject({
    title: localizedSchema.optional(),
    intro: localizedSchema.optional(),
    days: z.array(daySchema).optional(),
    costs: z
      .strictObject({
        ask: minutes.optional(),
        confront: minutes.optional(),
        wrongConfront: minutes.optional(),
        synthesize: minutes.optional(),
        wrongSynthesis: minutes.optional(),
        hint: minutes.optional(),
        /** Bizalomvesztés utáni hallgatás percben. */
        sulk: minutes.optional(),
      })
      .optional(),
    /** Szigorú igazságosság-ellenőrzés: minden kérdéshez ≥ 2 diszjunkt bizonyítékút. */
    fairness: z.enum(['strict', 'off']).optional(),
    persons: z.array(dialogue.person).min(1),
    evidence: z.array(evidenceSchema),
    syntheses: z.array(synthesisSchema),
    contradictions: z.array(contradictionSchema),
    locations: z.array(locationLinkSchema).optional(),
    board: z.strictObject({
      salt: z.string().regex(/^[0-9a-f]{32,}$/, 'A salt legalább 16 bájtnyi kisbetűs hex'),
      questions: z.array(questionSchema).min(1),
    }),
    verdicts: z.array(verdictSchema).min(1),
    hints: z.array(hintSchema).optional(),
  })
  .superRefine((d, ctx) => {
    const last = d.verdicts[d.verdicts.length - 1];
    if (
      last.answers?.length ||
      last.correct?.length ||
      last.minCorrect !== undefined ||
      last.maxCorrect !== undefined
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Az utolsó verdikt feltétel nélküli legyen (mindig legyen befejezés)',
        path: ['verdicts'],
      });
  });
export type DeductionDef = z.infer<typeof deductionSchema>;
export type DeductionPerson = DeductionDef['persons'][number];
