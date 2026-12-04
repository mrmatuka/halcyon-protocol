import { useEffect, useState } from 'react';
import { playerStorage } from '../persistence/playerStorage';
import { ALL_SLOT_IDS } from '../persistence/saveRepository';
import type { CatalogEntry } from './catalog';
import { adventureSaves } from './saves';

async function adventureProgress(entry: CatalogEntry) {
  const repository = adventureSaves(entry.manifest.id, playerStorage, entry.version);
  const results = await Promise.allSettled(ALL_SLOT_IDS.map((slot) => repository.load(slot)));
  const saves = results
    .flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
    .sort((a, b) => b.metadata.savedAt.localeCompare(a.metadata.savedAt));

  // Only the latest checkpoint of a run determines whether that run can be continued.
  const seenRuns = new Set<string>();
  const unfinished = saves.find(({ state }) => {
    if (state.runId && seenRuns.has(state.runId)) return false;
    if (state.runId) seenRuns.add(state.runId);
    return state.endingId === null;
  });

  return {
    entry,
    unfinished: unfinished && {
      ...unfinished.metadata,
      hp: unfinished.state.stats.eletero,
      maxHp: unfinished.state.maxHp,
      scenes: new Set(unfinished.state.route?.nodeIds ?? [unfinished.state.nodeId]).size,
      nodeId: unfinished.state.nodeId,
      heroId: unfinished.state.heroId,
      customPortrait: unfinished.state.customHero?.portrait,
      lastStep: unfinished.state.timeline?.at(-1),
    },
  };
}

export type AdventureProgress = Awaited<ReturnType<typeof adventureProgress>>;

/**
 * Reads the saves of every book whenever the shelf is visible (no adventure is open).
 * onLoaded must be stable between renders unless a reload is wanted.
 */
export function useAdventureProgress(
  enabled: boolean,
  entries: CatalogEntry[],
  revision: number,
  onLoaded: (progress: AdventureProgress[]) => void,
) {
  const [saved, setSaved] = useState<AdventureProgress[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    void Promise.all(entries.map(adventureProgress)).then((progress) => {
      if (!current) return;
      setSaved(progress);
      onLoaded(progress);
    });
    return () => {
      current = false;
    };
  }, [enabled, entries, revision, onLoaded]);
  return saved;
}
