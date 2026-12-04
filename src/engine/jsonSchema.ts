import { z } from 'zod';
import { chaptersFileSchema } from './chapters';
import { deductionSchema } from './deduction/schema';
import { explorationSchema } from './explore/schema';
import { townSchema } from './town/schema';
import { heroesSchema, itemsSchema, storySchema } from './schema';

/** A tartalomfájlok JSON Schema-i a zod sémákból. Kimeneti fájlnév → séma. */
export const contentJsonSchemas: Record<string, object> = {
  'heroes.schema.json': z.toJSONSchema(heroesSchema),
  'items.schema.json': z.toJSONSchema(itemsSchema),
  'nodes.schema.json': z.toJSONSchema(storySchema),
  'chapters.schema.json': z.toJSONSchema(chaptersFileSchema),
  'exploration.schema.json': z.toJSONSchema(explorationSchema),
  'deduction.schema.json': z.toJSONSchema(deductionSchema),
  'town.schema.json': z.toJSONSchema(townSchema),
};
