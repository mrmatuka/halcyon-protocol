import { z } from 'zod';
import { rngStateSchema, type RngState } from './core/rng';
import { gameStateSchema, type GameState } from './schema';
import { migrateV1ToV2 } from './migrations/v1ToV2';
import { gameStateV2Schema, type GameStateV2 } from './state/gameStateV2';

export const SAVE_FORMAT_VERSION = 1 as const;

export const serializedSaveSchema = z.strictObject({
  version: z.number().int(),
  state: gameStateSchema,
  rng: rngStateSchema,
});

export type SerializedSave = z.infer<typeof serializedSaveSchema>;

/** Szerializálja a játékállapotot és az RNG-állapotot verziózott JSON szöveggé. */
export function serializeGame(state: GameState, rng: RngState): string {
  const payload: SerializedSave = {
    version: SAVE_FORMAT_VERSION,
    state: gameStateSchema.parse(state),
    rng: rngStateSchema.parse(rng),
  };
  return JSON.stringify(payload);
}

/** Visszaállítja a játékállapotot és az RNG-állapotot JSON szövegből. */
export function deserializeGame(json: string): { state: GameState; rng: RngState } {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error('Érvénytelen JSON mentés.');
  }
  if (
    typeof raw !== 'object' ||
    raw === null ||
    !('version' in raw) ||
    (raw as { version: unknown }).version !== SAVE_FORMAT_VERSION
  ) {
    throw new Error(`Nem támogatott vagy hiányzó mentési verzió (várt: ${SAVE_FORMAT_VERSION}).`);
  }
  const parsed = serializedSaveSchema.parse(raw);
  return { state: parsed.state, rng: parsed.rng };
}

// ---------- Mentésformátum v2 (E2.3) ----------
// Additív: az alkalmazás az E3 gazdáig v1-et ír (lásd PLAN_ENGINE.md). A lusta migráció olvasója és a v2 író
// már kész és tesztelt, így a formátumváltás egyetlen, visszafordítható kapcsoló lesz.

export const SAVE_FORMAT_VERSION_V2 = 2 as const;

export const serializedSaveV2Schema = z.strictObject({
  version: z.literal(SAVE_FORMAT_VERSION_V2),
  state: gameStateV2Schema,
  rng: rngStateSchema,
});

export function serializeGameV2(state: GameStateV2, rng: RngState): string {
  return JSON.stringify({
    version: SAVE_FORMAT_VERSION_V2,
    state: gameStateV2Schema.parse(state),
    rng: rngStateSchema.parse(rng),
  });
}

/**
 * Lusta migráció (S1): v1 és v2 szöveget is olvas, memóriában v2 állapotot ad.
 * A lemezen lévő szöveget nem módosítja; ismeretlen verzióra hibát dob.
 */
export function deserializeGameToV2(json: string): {
  state: GameStateV2;
  rng: RngState;
  migrated: boolean;
} {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error('Érvénytelen JSON mentés.');
  }
  const version =
    typeof raw === 'object' && raw !== null && 'version' in raw
      ? (raw as { version: unknown }).version
      : undefined;
  if (version === SAVE_FORMAT_VERSION) {
    const { state, rng } = deserializeGame(json);
    return { ...migrateV1ToV2(state, rng), migrated: true };
  }
  if (version === SAVE_FORMAT_VERSION_V2) {
    const parsed = serializedSaveV2Schema.parse(raw);
    return { state: parsed.state, rng: parsed.rng, migrated: false };
  }
  throw new Error(
    `Nem támogatott vagy hiányzó mentési verzió (támogatott: ${SAVE_FORMAT_VERSION}, ${SAVE_FORMAT_VERSION_V2}).`,
  );
}
