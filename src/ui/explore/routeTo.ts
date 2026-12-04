import type { ExplorationDef } from '../../engine/explore/schema';

/**
 * Legrövidebb út (perc szerint) a kijáratokon át a jelenlegi helyről a célig. Csak ismert helyeken át vezet;
 * a feltételes kijáratokat a motor lépésenként ellenőrzi (ha egy lépés nem sikerül, az utazás megáll).
 */
export function routeTo(
  def: Pick<ExplorationDef, 'locations'>,
  from: string,
  to: string,
  known: Set<string>,
): { exits: string[]; minutes: number } | null {
  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, { loc: string; exit: string }>();
  const queue = [from];
  while (queue.length) {
    queue.sort((a, b) => dist.get(a)! - dist.get(b)!);
    const cur = queue.shift()!;
    if (cur === to) break;
    const loc = def.locations.find((l) => l.id === cur);
    for (const e of loc?.exits ?? []) {
      if (!known.has(e.to)) continue;
      const d = dist.get(cur)! + (e.cost?.minutes ?? 0);
      if (d < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, d);
        prev.set(e.to, { loc: cur, exit: e.id });
        queue.push(e.to);
      }
    }
  }
  if (!dist.has(to) || from === to) return null;
  const exits: string[] = [];
  for (let at = to; at !== from; at = prev.get(at)!.loc) exits.unshift(prev.get(at)!.exit);
  return { exits, minutes: dist.get(to)! };
}
