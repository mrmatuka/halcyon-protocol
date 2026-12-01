import { z } from 'zod';

export const productionAppId = z.string().regex(/^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+$/);
export const sha256Digest = z.string().regex(/^[a-f0-9]{64}$/);

export function androidReleaseVersion(tag: string) {
  const match = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(tag);
  if (!match) throw new Error('Expected a stable tag in vMAJOR.MINOR.PATCH form.');
  const [, major, minor, patch] = match.map(Number);
  const versionCode = major * 1_000_000 + minor * 1_000 + patch;
  if (minor >= 1000 || patch >= 1000 || versionCode < 1 || versionCode > 2_100_000_000) {
    throw new Error('Release tag is outside the Android versionCode range.');
  }
  return { versionName: tag.slice(1), versionCode };
}

export const releaseAsset = 'kalandpolc.apk';
export const androidReleaseMetadata = z.strictObject({
  schema: z.literal(1),
  applicationId: productionAppId,
  versionName: z.string(),
  versionCode: z.number().int().min(1).max(2_100_000_000),
  minSdk: z.literal(33),
  asset: z.literal(releaseAsset),
  byteLength: z.number().int().positive(),
  sha256: sha256Digest,
  certificateSha256: sha256Digest,
});
