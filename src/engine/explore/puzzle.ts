import { sha256Hex } from '../core/sha256';
import type { Puzzle } from './schema';

/** Bevitel normalizálása (docs/exploration-spec.md 2.9). */
export function normalizeAnswer(
  puzzle: Pick<Puzzle, 'kind'>,
  value: string | readonly string[],
): string {
  if (puzzle.kind === 'sequence') {
    return (Array.isArray(value) ? value : [value]).join(',');
  }
  const raw = Array.isArray(value) ? value.join('') : String(value);
  if (puzzle.kind === 'digits') return raw.replace(/\D/g, '');
  return raw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/** `SHA-256(salt + ":" + normalizált_válasz)`, kisbetűs hex. */
export function puzzleHash(salt: string, normalized: string): string {
  return sha256Hex(`${salt}:${normalized}`);
}

export function isCorrectAnswer(puzzle: Puzzle, value: string | readonly string[]): boolean {
  const normalized = normalizeAnswer(puzzle, value);
  if (puzzle.kind === 'digits' && puzzle.length && normalized.length !== puzzle.length)
    return false;
  return puzzle.hashes.includes(puzzleHash(puzzle.salt, normalized));
}
