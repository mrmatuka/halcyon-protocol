import { z } from 'zod';
import { idSchema } from '../schema';

/**
 * Közös párbeszéd modul (PLAN_NEWTYPES.md 2.1): személyek, témák, állítások. A `deduction` és a `town`
 * motor is ezt használja; a feltétel- és hatássémát a motor adja (mindkettőnek saját kiegészítései vannak).
 */

const text = z.string().min(1);
export const dialogueTextSchema = z.strictObject({ hu: text, en: text.optional() });
export type DialogueText = z.infer<typeof dialogueTextSchema>;

const minutes = z.number().int().min(0);

export function dialogueSchemas<C extends z.ZodTypeAny, E extends z.ZodTypeAny>(
  condition: C,
  effect: E,
) {
  const statement = z.strictObject({
    id: idSchema,
    text: dialogueTextSchema,
    visible: condition.optional(),
    effects: z.array(effect).optional(),
    /** Szerzői jelölő: az állítás hazugság. A játékos nem látja; a validátor és a megoldókulcs használja. */
    lie: z.boolean().optional(),
  });
  const topic = z.strictObject({
    id: idSchema,
    label: dialogueTextSchema,
    visible: condition.optional(),
    cost: z.strictObject({ minutes }).optional(),
    statements: z.array(statement).min(1),
  });
  const person = z.strictObject({
    id: idSchema,
    name: dialogueTextSchema,
    role: dialogueTextSchema.optional(),
    portrait: z.string().min(1).optional(),
    /** Mikor beszélhető (pl. menetrend, nincs elutazva). Hiányában mindig. */
    present: condition.optional(),
    absentText: dialogueTextSchema.optional(),
    /** Kezdő bizalom (rossz szembesítés csökkenti). */
    trust: z.number().int().min(1).max(9).optional(),
    topics: z.array(topic).min(1),
  });
  return { statement, topic, person };
}

export interface DialogueStatement<C, E> {
  id: string;
  text: DialogueText;
  visible?: C;
  effects?: E[];
  lie?: boolean;
}
export interface DialogueTopic<C, E> {
  id: string;
  label: DialogueText;
  visible?: C;
  cost?: { minutes: number };
  statements: DialogueStatement<C, E>[];
}
export interface DialoguePerson<C, E> {
  id: string;
  name: DialogueText;
  role?: DialogueText;
  portrait?: string;
  present?: C;
  absentText?: DialogueText;
  trust?: number;
  topics: DialogueTopic<C, E>[];
}

/** Egyedi azonosítók ellenőrzése: személy, téma (személyen belül), állítás (globálisan). */
export function dialogueIdIssues<C, E>(persons: readonly DialoguePerson<C, E>[]): string[] {
  const issues: string[] = [];
  const seen = (ids: string[], what: string) => {
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
    for (const id of new Set(dup)) issues.push(`Ismétlődő ${what}: „${id}"`);
  };
  seen(
    persons.map((p) => p.id),
    'személy',
  );
  for (const p of persons)
    seen(
      p.topics.map((t) => t.id),
      `téma (${p.id})`,
    );
  seen(
    persons.flatMap((p) => p.topics.flatMap((t) => t.statements.map((s) => s.id))),
    'állítás',
  );
  return issues;
}

/** Egy állítás és gazdája (személy, téma) azonosító alapján. */
export function findStatement<C, E>(persons: readonly DialoguePerson<C, E>[], statementId: string) {
  for (const person of persons)
    for (const topic of person.topics) {
      const statement = topic.statements.find((s) => s.id === statementId);
      if (statement) return { person, topic, statement };
    }
  return undefined;
}

export function visibleTopics<C, E>(
  person: DialoguePerson<C, E>,
  holds: (c: C | undefined) => boolean,
): DialogueTopic<C, E>[] {
  return person.topics.filter((t) => holds(t.visible));
}

export function visibleStatements<C, E>(
  topic: DialogueTopic<C, E>,
  holds: (c: C | undefined) => boolean,
): DialogueStatement<C, E>[] {
  return topic.statements.filter((s) => holds(s.visible));
}
