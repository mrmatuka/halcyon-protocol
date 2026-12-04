import { sha256Hex } from './sha256';

/**
 * Rejtett válasz (ügytábla, kód): `SHA-256(salt + ":" + kulcs + ":" + érték)`, kisbetűs hex.
 * A kulcs (pl. kérdésazonosító) miatt ugyanaz az opció két kérdésnél más hash-t ad.
 */
export function answerHash(salt: string, key: string, value: string): string {
  return sha256Hex(`${salt}:${key}:${value}`);
}

export function isHashedAnswer(
  salt: string,
  key: string,
  value: string,
  hashes: readonly string[],
): boolean {
  return hashes.includes(answerHash(salt, key, value));
}
