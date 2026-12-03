import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import {
  contentDigest,
  goldenPlan,
  listBookIds,
  loadBookContent,
  traceRun,
  type GoldenBook,
} from '../../tools/lib/goldenTrace';

/**
 * E1.1 – Arany teszt. A refaktor (PLAN_ENGINE.md E1–E3) biztonsági hálója: a mostani motor
 * rögzített végigjátszásai a négy beépített könyvön **bitre azonosan** kell hogy megismétlődjenek.
 * Ha egy könyv tartalma szándékosan változott: `npm run golden:record` (de motor-refaktor közben
 * a pillanatképet nem szabad újrarögzíteni).
 */
const RERECORD = 'Ha a könyv tartalma szándékosan változott, futtasd: npm run golden:record';

function readGolden(bookId: string): GoldenBook {
  const file = `tests/fixtures/golden/${bookId}.json`;
  expect(existsSync(file), `Hiányzik a pillanatkép: ${file}. ${RERECORD}`).toBe(true);
  return JSON.parse(readFileSync(file, 'utf8')) as GoldenBook;
}

describe('E1.1 – arany teszt (a motor viselkedése a refaktor előtt)', () => {
  const bookIds = listBookIds();

  it('mind a négy beépített könyvhöz van pillanatkép', () => {
    expect(bookIds).toEqual([
      'csendes-jel',
      'haromszor-ellopott-ora',
      'lantern-keeper',
      'orokolt-ejszaka',
    ]);
  });

  for (const bookId of bookIds) {
    describe(bookId, () => {
      const golden = readGolden(bookId);
      const content = loadBookContent(bookId);

      it('a tartalom azonos a rögzítettel', () => {
        expect(contentDigest(content), `A(z) ${bookId} tartalma változott. ${RERECORD}`).toBe(
          golden.contentDigest,
        );
      });

      it('a rögzített futások terve azonos a mostanival (hősök, stratégiák, seedek)', () => {
        const planned = goldenPlan(content).map(({ strategy, heroId, seed }) => ({
          strategy,
          heroId,
          seed,
        }));
        const recorded = golden.runs.map(({ strategy, heroId, seed }) => ({
          strategy,
          heroId,
          seed,
        }));
        expect(recorded).toEqual(planned);
      });

      it('a pillanatkép nem üres: több különböző befejezés szerepel benne, holtpont és lépéskorlát nélkül', () => {
        const endings = new Set(golden.runs.map((run) => run.endingId));
        expect(endings.size).toBeGreaterThanOrEqual(2);
        expect([...endings].filter((id) => id === 'DEADLOCK' || id === 'STEP_LIMIT')).toEqual([]);
        expect(golden.runs.every((run) => run.steps > 0)).toBe(true);
      });

      it('minden végigjátszás bitre azonos a rögzítettel', () => {
        const mismatches: string[] = [];
        for (const run of golden.runs) {
          const actual = traceRun(content, run.heroId, run.strategy, run.seed);
          if (JSON.stringify(actual) !== JSON.stringify(run)) {
            mismatches.push(
              `${run.strategy}/${run.heroId}/${run.seed}: várt ${run.endingId} ${run.steps} lépés, kapott ${actual.endingId} ${actual.steps} lépés`,
            );
          }
        }
        expect(mismatches).toEqual([]);
      });
    });
  }
});
