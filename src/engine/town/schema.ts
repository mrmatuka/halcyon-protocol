import { z } from 'zod';
import { dialogueSchemas, dialogueTextSchema } from '../core/dialogue';
import { idSchema } from '../schema';
import {
  conditionSchema,
  exploreEffectSchema,
  explorationFields,
  startExists,
  type ExploreCondition,
  type ExploreEffect,
} from '../explore/schema';

/** Időhurok-város (`town`) fejezet: az exploration bővítése személyekkel, menetrenddel és várakozással. */

const dialogue = dialogueSchemas(conditionSchema, exploreEffectSchema);
const minute = z.number().int().min(0);

export const scheduleEntrySchema = z
  .strictObject({
    /** Abszolút perc (a hurok minden napján ugyanaz, mert az óra visszaáll). */
    from: minute,
    to: minute,
    at: idSchema,
    activity: dialogueTextSchema.optional(),
  })
  .refine((e) => e.from < e.to, 'A menetrend-bejegyzés vége a kezdete után legyen');

export const npcSchema = dialogue.person.extend({
  schedule: z.array(scheduleEntrySchema).min(1),
});
export type Npc = z.infer<typeof npcSchema>;

/** Nevesített tudás (a mag nyomai): a „Amit tudok” napló címei. */
export const noteSchema = z.strictObject({
  id: idSchema,
  title: dialogueTextSchema,
  text: dialogueTextSchema,
});

export const townSchema = z
  .strictObject({
    ...explorationFields,
    npcs: z.array(npcSchema),
    notes: z.array(noteSchema),
    /** A felkínált várakozási idők percben. */
    waits: z.array(z.number().int().positive()).min(1).optional(),
  })
  .superRefine(startExists);
export type TownDef = z.infer<typeof townSchema>;
export type { ExploreCondition as TownCondition, ExploreEffect as TownEffect };
