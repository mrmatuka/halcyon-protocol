import { z } from 'zod';
import { rngStateSchema } from '../core/rng';
import { heroSchema, idSchema, statsSchema } from '../schema';

/** Mentésformátum v2 állapotburka (docs/save-format-v2.md 3. pont). Az E2.2 első lépése: típusok és séma. */

const counterInt = z.number().int();
const unique = <T>(a: readonly T[]) => new Set(a).size === a.length;

const characterFields = {
  heroId: idSchema.optional(),
  customHero: heroSchema.optional(),
  difficultyModifier: z.number().int().min(-4).max(4).optional(),
  stats: statsSchema.optional(),
  maxHp: z.number().int().min(1).optional(),
  cardUsed: z.boolean().optional(),
};
const sharedFields = {
  items: z.array(idSchema).refine(unique, 'A tárgyak nem ismétlődhetnek'),
  flags: z.record(idSchema, z.boolean()),
  counters: z.record(idSchema, counterInt),
  clues: z.array(idSchema).refine(unique, 'A nyomok nem ismétlődhetnek'),
  clock: z.number().int().min(0).optional(),
};

/** A karakter modul mezői vagy mind megvannak, vagy mind hiányoznak. */
function characterAllOrNone(
  c: {
    heroId?: unknown;
    stats?: unknown;
    maxHp?: unknown;
    cardUsed?: unknown;
    customHero?: unknown;
    difficultyModifier?: unknown;
  },
  ctx: z.RefinementCtx,
) {
  const core = [c.heroId, c.stats, c.maxHp, c.cardUsed];
  const present = core.filter((v) => v !== undefined).length;
  if (present !== 0 && present !== core.length) {
    ctx.addIssue({
      code: 'custom',
      message:
        'A karakter modul mezői (heroId, stats, maxHp, cardUsed) vagy mind megvannak, vagy mind hiányoznak',
    });
  }
  if (present === 0 && (c.customHero !== undefined || c.difficultyModifier !== undefined)) {
    ctx.addIssue({
      code: 'custom',
      message: 'Karakter nélkül nincs customHero és difficultyModifier',
    });
  }
}

export const coreStateSchema = z
  .strictObject({ ...characterFields, ...sharedFields })
  .superRefine(characterAllOrNone);
export type CoreState = z.infer<typeof coreStateSchema>;

/** Az idővonal pillanatképe: a customHero a futás tulajdona, nem a lépésé. */
export const snapshotCoreSchema = z
  .strictObject({ ...characterFields, ...sharedFields })
  .omit({ customHero: true });

export const chapterEnvelopeSchema = z.strictObject({
  engine: z.string().min(1),
  v: z.number().int().min(1),
  state: z.unknown(),
});
export type ChapterEnvelope = z.infer<typeof chapterEnvelopeSchema>;

export const routeSegmentSchema = z.strictObject({
  chapterId: idSchema,
  ids: z.array(idSchema).min(1),
});
export type RouteSegment = z.infer<typeof routeSegmentSchema>;

const chaptersRecord = z.record(idSchema, chapterEnvelopeSchema);

export const bookStateSchema = z
  .strictObject({
    chapterId: idSchema,
    chapters: chaptersRecord,
    visited: z.array(idSchema).refine(unique, 'A látogatott fejezetek nem ismétlődhetnek'),
    endingId: idSchema.nullable(),
    route: z
      .strictObject({ segments: z.array(routeSegmentSchema), partial: z.boolean() })
      .optional(),
  })
  .superRefine((b, ctx) => {
    if (!(b.chapterId in b.chapters)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Az aktuális fejezet állapota hiányzik',
        path: ['chapters'],
      });
    }
    // 4. invariáns: a nem utolsó szegmensek fejezetei „elhagyottak”.
    const segments = b.route?.segments ?? [];
    for (const seg of segments.slice(0, -1)) {
      if (!b.visited.includes(seg.chapterId)) {
        ctx.addIssue({
          code: 'custom',
          message: `A(z) „${seg.chapterId}" fejezetet elhagyták, de nincs a visited listában`,
          path: ['visited'],
        });
      }
    }
  });
export type BookState = z.infer<typeof bookStateSchema>;

export const snapshotSchema = z.strictObject({
  core: snapshotCoreSchema,
  chapterId: idSchema,
  chapters: chaptersRecord,
  visited: z.array(idSchema),
});
export type Snapshot = z.infer<typeof snapshotSchema>;

export const timelineStepSchema = z.strictObject({
  before: snapshotSchema,
  rng: rngStateSchema,
  routeLength: z.number().int().min(1),
  choiceId: idSchema,
  /** Csomópont-azonosító vagy `chapter:<id>[#<entry>]`. */
  target: z.string().min(1),
  outcome: z.enum(['chosen', 'success', 'failure']),
});
export type TimelineStep = z.infer<typeof timelineStepSchema>;

export const gameStateV2Schema = z.strictObject({
  core: coreStateSchema,
  book: bookStateSchema,
  /** Időhurok: a hurok kezdőmagja (ide áll vissza a világ). Csak `loop` modullal. */
  loop: z.strictObject({ origin: snapshotCoreSchema }).optional(),
  runId: z.string().min(1).optional(),
  timeline: z.array(timelineStepSchema).max(250).optional(),
});
export type GameStateV2 = z.infer<typeof gameStateV2Schema>;
