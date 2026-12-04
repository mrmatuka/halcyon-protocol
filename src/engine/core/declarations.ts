import { z } from 'zod';
import { idSchema } from '../schema';

/**
 * Hatókör: `run` = egy futásra érvényes; `knowledge` = a hurok-újraindítást túléli (Időhurok, `loop` modul);
 * `persistent` fenntartott (később, könyvszintű mentéshez).
 */
const scopeSchema = z
  .enum(['run', 'knowledge', 'persistent'])
  .default('run')
  .refine((s) => s !== 'persistent', 'A „persistent” hatókör fenntartott, még nem használható');
export type Scope = 'run' | 'knowledge';

export const flagDeclarationSchema = z.strictObject({
  id: idSchema,
  scope: scopeSchema,
});
export type FlagDeclaration = z.infer<typeof flagDeclarationSchema>;

export const counterDeclarationSchema = z
  .strictObject({
    id: idSchema,
    min: z.number().int().min(0).default(0),
    max: z.number().int().optional(),
    start: z.number().int().optional(),
    scope: scopeSchema,
  })
  .superRefine((c, ctx) => {
    if (c.max !== undefined && c.max < c.min) {
      ctx.addIssue({ code: 'custom', message: 'A max nem lehet kisebb a minnél', path: ['max'] });
    }
    if (c.start !== undefined && (c.start < c.min || (c.max !== undefined && c.start > c.max))) {
      ctx.addIssue({
        code: 'custom',
        message: 'A kezdőérték a tartományon kívül van',
        path: ['start'],
      });
    }
  });
export type CounterDeclaration = z.infer<typeof counterDeclarationSchema>;

/** A hatások által használt tartomány-deklaráció (számlálónként). */
export type CounterBounds = { min?: number; max?: number };
