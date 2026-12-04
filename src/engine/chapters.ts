import { z } from 'zod';
import { counterDeclarationSchema, flagDeclarationSchema } from './core/declarations';
import { effectSchema, idSchema } from './schema';

/** A nyilvántartott fejezetmotorok. Ismeretlen motor betöltési hiba, nem csendes kihagyás. */
export const KNOWN_ENGINES = ['story', 'exploration', 'deduction', 'town'] as const;
export type EngineId = (typeof KNOWN_ENGINES)[number];

/** A fejezet belépési pontját a `chapters.json` fájlból a gazda adja a motornak. */
const chapterFile = z
  .string()
  .regex(/^[A-Za-z0-9_][A-Za-z0-9_./-]*\.json$/, 'Érvénytelen fájlútvonal')
  .refine(
    (p) => !p.split('/').some((part) => part === '..' || part === '.'),
    'Érvénytelen fájlútvonal',
  );

const chapterSchema = z.strictObject({
  id: idSchema,
  engine: z.string().refine((e) => (KNOWN_ENGINES as readonly string[]).includes(e), {
    message: `Ismeretlen motor (ismert: ${KNOWN_ENGINES.join(', ')})`,
  }),
  file: chapterFile,
  title: z.strictObject({ hu: z.string().min(1), en: z.string().min(1).optional() }).optional(),
  entry: idSchema.optional(),
});
export type ChapterDeclaration = z.infer<typeof chapterSchema>;

const uniqueIds = (items: readonly { id: string }[]) =>
  new Set(items.map((i) => i.id)).size === items.length;

/**
 * Időhurok modul (PLAN_NEWTYPES.md 4.1): `resetAt`-kor (vagy halálkor, vagy `resetLoop` határidővel) a világ
 * újraindul a `restart` pontról; csak a `knowledge` hatókörű flagek/számlálók és (alapból) a nyomok maradnak meg.
 * A hurkok számát a `counter` számláló tartja (maga is tudás).
 */
export const loopDeclarationSchema = z.strictObject({
  resetAt: z.number().int().min(1),
  restart: z.strictObject({ chapterId: idSchema, entry: idSchema.optional() }),
  counter: idSchema.default('hurok'),
  keepClues: z.boolean().default(true),
  onDeath: z.enum(['reset', 'ending']).default('reset'),
});
export type LoopDeclaration = z.output<typeof loopDeclarationSchema>;

export const chaptersFileSchema = z
  .strictObject({
    start: idSchema,
    /** Könyvszintű halál-befejezés (karakter modullal); a story fejezetek `deathEndingId`-jától független. */
    deathEndingId: idSchema.optional(),
    chapters: z.array(chapterSchema).min(1),
    counters: z.array(counterDeclarationSchema).optional(),
    flags: z.array(flagDeclarationSchema).optional(),
    loop: loopDeclarationSchema.optional(),
  })
  .superRefine((f, ctx) => {
    if (f.loop && !f.chapters.some((c) => c.id === f.loop!.restart.chapterId))
      ctx.addIssue({
        code: 'custom',
        message: 'A hurok újraindítási fejezete nem létezik',
        path: ['loop', 'restart'],
      });
    if (!uniqueIds(f.chapters))
      ctx.addIssue({
        code: 'custom',
        message: 'A fejezetazonosítók nem ismétlődhetnek',
        path: ['chapters'],
      });
    if (!f.chapters.some((c) => c.id === f.start))
      ctx.addIssue({ code: 'custom', message: 'A kezdőfejezet nem létezik', path: ['start'] });
    if (f.counters && !uniqueIds(f.counters))
      ctx.addIssue({
        code: 'custom',
        message: 'A számlálók azonosítói nem ismétlődhetnek',
        path: ['counters'],
      });
    if (f.flags && !uniqueIds(f.flags))
      ctx.addIssue({
        code: 'custom',
        message: 'A flagek azonosítói nem ismétlődhetnek',
        path: ['flags'],
      });
  });
export type ChaptersFile = z.input<typeof chaptersFileSchema>;

export interface NormalizedChapters {
  start: string;
  deathEndingId?: string;
  chapters: ChapterDeclaration[];
  counters: z.output<typeof counterDeclarationSchema>[];
  flags: z.output<typeof flagDeclarationSchema>[];
  loop?: LoopDeclaration;
}

/** A fejezetek azonosítója a `chapters.json` nélküli (mai) könyvekhez. A mentés-migráció is ezt használja. */
export const LEGACY_CHAPTER_ID = 'main';

/**
 * Egyféle belső modellre hoz: `chapters.json` nélkül egyetlen `main` story fejezet a mai `nodes.json`-ból.
 * A betöltő feladata; a motorok és a gazda már csak a normalizált alakot látják.
 */
export function normalizeChapters(raw: unknown): NormalizedChapters {
  if (raw === undefined) {
    return {
      start: LEGACY_CHAPTER_ID,
      chapters: [{ id: LEGACY_CHAPTER_ID, engine: 'story', file: 'nodes.json' }],
      counters: [],
      flags: [],
    };
  }
  const file = chaptersFileSchema.parse(raw);
  return {
    start: file.start,
    ...(file.deathEndingId ? { deathEndingId: file.deathEndingId } : {}),
    chapters: file.chapters,
    counters: file.counters ?? [],
    flags: file.flags ?? [],
    ...(file.loop ? { loop: file.loop } : {}),
  };
}

// ---------- Óra modul (manifest) ----------

const clockTime = z.number().int().min(0);

export const clockDeclarationSchema = z
  .strictObject({
    start: clockTime,
    display: z.enum(['hhmm', 'minutes', 'turns']),
    deadlines: z.array(
      z.strictObject({
        id: idSchema,
        at: clockTime,
        effects: z.array(effectSchema),
        /** Az eseményről szóló szöveg (a naplóba kerül). */
        text: z
          .strictObject({ hu: z.string().min(1), en: z.string().min(1).optional() })
          .optional(),
        /** Opcionális kilépés: fejezetváltás vagy befejezés (az effektek után). */
        exit: z
          .union([
            z.strictObject({
              type: z.literal('goToChapter'),
              chapterId: idSchema,
              entry: idSchema.optional(),
            }),
            z.strictObject({ type: z.literal('ending'), endingId: idSchema }),
            /** Időhurok: a világ újraindul (csak `loop` modullal). */
            z.strictObject({ type: z.literal('resetLoop') }),
          ])
          .optional(),
        once: z.literal(true),
      }),
    ),
  })
  .superRefine((c, ctx) => {
    if (!uniqueIds(c.deadlines))
      ctx.addIssue({
        code: 'custom',
        message: 'A határidők azonosítói nem ismétlődhetnek',
        path: ['deadlines'],
      });
  });
export type ClockDeclaration = z.infer<typeof clockDeclarationSchema>;
