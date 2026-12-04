import { dialogueIdIssues } from '../core/dialogue';
import {
  validateExploration,
  type ExploreBookInfo,
  type ExploreValidation,
} from '../explore/validate';
import type { ExplorationDef } from '../explore/schema';
import type { TownDef } from './schema';

/** A város validátora: az exploration ellenőrzései + személyek, menetrend, jegyzetek. */
export function validateTown(def: TownDef, book: ExploreBookInfo): ExploreValidation {
  const base = validateExploration(def as unknown as ExplorationDef, book);
  const errors = [...base.errors];
  const warnings = [...base.warnings];
  const err = (path: string, message: string) => errors.push({ path, message });
  for (const issue of dialogueIdIssues(def.npcs)) err('npcs', issue);
  const locations = new Set(def.locations.map((l) => l.id));
  const notes = new Set<string>();
  def.notes.forEach((n, i) => {
    if (notes.has(n.id)) err(`notes[${i}]`, `Ismétlődő jegyzet: „${n.id}".`);
    notes.add(n.id);
  });
  if (!book.hasClock && def.npcs.length) err('npcs', 'A menetrendhez óra modul kell.');
  def.npcs.forEach((n, ni) => {
    n.schedule.forEach((e, ei) => {
      if (!locations.has(e.at))
        err(`npcs[${ni}].schedule[${ei}]`, `Ismeretlen helyszín: „${e.at}".`);
    });
    const sorted = [...n.schedule].sort((a, b) => a.from - b.from);
    for (let i = 1; i < sorted.length; i++)
      if (sorted[i].from < sorted[i - 1].to)
        err(
          `npcs[${ni}].schedule`,
          `A(z) „${n.id}" menetrendje átfed (${sorted[i - 1].from}–${sorted[i - 1].to} és ${sorted[i].from}–${sorted[i].to}).`,
        );
    n.topics.forEach((t, ti) =>
      t.statements.forEach((s, si) =>
        (s.effects ?? []).forEach((e, k) => {
          if (e.type === 'addClue' && !notes.has(e.clueId))
            warnings.push({
              path: `npcs[${ni}].topics[${ti}].statements[${si}].effects[${k}]`,
              message: `A(z) „${e.clueId}" nyomnak nincs jegyzete (notes) – a naplóban nem jelenik meg.`,
            });
        }),
      ),
    );
  });
  return { errors, warnings };
}
