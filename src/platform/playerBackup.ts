import { z } from 'zod';
import { gameStateSchema } from '../engine/schema';
import { rngStateSchema } from '../engine/core/rng';
import { ALL_SLOT_IDS } from '../persistence/saveRepository';
import { discoveriesKey, discoverySchema, readDiscoveries } from './discoveries';
import { playerStorage } from '../persistence/playerStorage';
import { profilesSchema, readProfiles, writeProfiles } from './profiles';
import { adventureSaves } from './saves';

const saveEntry = z.strictObject({
  slotId: z.enum(ALL_SLOT_IDS),
  savedAt: z.iso.datetime({ offset: true }),
  heroName: z.string().min(1),
  nodeTitle: z.string().min(1),
  state: gameStateSchema,
  rng: rngStateSchema,
});
const backupSchema = z.strictObject({
  version: z.literal(1),
  profiles: profilesSchema,
  adventures: z.record(
    z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    z.strictObject({
      saves: z.array(saveEntry).max(ALL_SLOT_IDS.length),
      runs: discoverySchema,
    }),
  ),
});
export type PlayerBackup = z.infer<typeof backupSchema>;

export async function createBackup(ids: string[]): Promise<PlayerBackup> {
  return {
    version: 1,
    profiles: readProfiles(),
    adventures: Object.fromEntries(
      await Promise.all(
        ids.map(async (id) => {
          const repo = adventureSaves(id);
          const slots = (await repo.listSlots()).filter((slot) => slot.status === 'ok');
          const saves = await Promise.all(
            slots.map(async ({ slotId }) => {
              const { state, rng, metadata } = await repo.load(slotId);
              return { ...metadata, state, rng };
            }),
          );
          return [id, { saves, runs: readDiscoveries(id) }];
        }),
      ),
    ),
  };
}

export async function readBackup(file: File) {
  if (file.size > 16 * 1024 * 1024) throw new Error('Backup exceeds 16 MB.');
  const data = backupSchema.parse(JSON.parse(await file.text()));
  for (const { saves } of Object.values(data.adventures)) {
    if (new Set(saves.map((save) => save.slotId)).size !== saves.length)
      throw new Error('Duplicate save slot.');
  }
  return data;
}

export async function restoreBackup(backup: PlayerBackup, replace: boolean) {
  const local = readProfiles();
  const merged = new Map(local.profiles.map((profile) => [profile.id, profile]));
  for (const profile of backup.profiles.profiles) {
    if (replace || !merged.has(profile.id)) merged.set(profile.id, profile);
  }
  const profiles = profilesSchema.parse({
    version: 1,
    profiles: [...merged.values()],
    defaultId: replace ? backup.profiles.defaultId : (local.defaultId ?? backup.profiles.defaultId),
    assignments: replace
      ? { ...local.assignments, ...backup.profiles.assignments }
      : { ...backup.profiles.assignments, ...local.assignments },
  });
  for (const [id, entry] of Object.entries(backup.adventures)) {
    const repo = adventureSaves(id);
    const occupied = (await repo.listSlots()).filter((slot) => slot.status !== 'empty');
    for (const { slotId, state, rng, ...metadata } of entry.saves) {
      if (!replace && occupied.some((slot) => slot.slotId === slotId)) continue;
      await repo.save(slotId, state, rng, metadata);
    }
    const runs = new Map(readDiscoveries(id).map((run) => [run.id, run]));
    for (const run of entry.runs) if (replace || !runs.has(run.id)) runs.set(run.id, run);
    playerStorage.setItem(discoveriesKey(id), JSON.stringify([...runs.values()].slice(-36)));
  }
  writeProfiles(profiles);
  return profiles;
}
