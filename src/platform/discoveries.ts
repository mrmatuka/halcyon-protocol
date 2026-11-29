import { z } from 'zod';
import { idSchema, type GameState } from '../engine/schema';
import { playerStorage } from '../persistence/playerStorage';

export const discoverySchema = z
  .array(
    z.strictObject({
      id: z.string(),
      hero: z.string(),
      route: z.array(idSchema),
      ending: idSchema.nullable(),
    }),
  )
  .max(36);
export type Discoveries = z.infer<typeof discoverySchema>;

export function discoveriesKey(id: string) {
  return `kalandjatek:discoveries:${id}`;
}

export function readDiscoveries(id: string): Discoveries {
  try {
    return discoverySchema.parse(JSON.parse(playerStorage.getItem(discoveriesKey(id)) ?? '[]'));
  } catch {
    return [];
  }
}

export function recordDiscovery(id: string, state: GameState, hero: string) {
  const route = state.route?.nodeIds ?? [state.nodeId];
  const run = {
    id: state.runId ?? `legacy-${hero}-${route[0]}-${state.nodeId}`,
    hero,
    route,
    ending: state.endingId,
  };
  const discoveries = readDiscoveries(id).filter((entry) => entry.id !== run.id);
  const all = [...discoveries, run];
  const endings = new Map(
    all.flatMap((entry) => (entry.ending ? [[entry.ending, entry] as const] : [])),
  );
  const recent = new Map(all.slice(-24).map((entry) => [entry.id, entry]));
  for (const entry of endings.values()) recent.set(entry.id, entry);
  playerStorage.setItem(discoveriesKey(id), JSON.stringify([...recent.values()].slice(-36)));
}

export function forkRun(state: GameState, index: number, runId: string) {
  const step = state.timeline?.[index];
  if (!step) return undefined;
  const route = state.route ?? { nodeIds: [step.before.nodeId], partial: true };
  return {
    state: {
      ...step.before,
      customHero: state.customHero,
      runId,
      route: { ...route, nodeIds: route.nodeIds.slice(0, step.routeLength) },
      timeline: state.timeline?.slice(0, index),
    },
    rng: step.rng,
  };
}
