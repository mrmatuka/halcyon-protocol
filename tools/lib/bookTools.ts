import type { DeductionDef } from '../../src/engine/deduction/schema';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import { dispatchHostAction, hostActions, startBook } from '../../src/engine/host/host';
import {
  initialBookCore,
  loadBook,
  type BookFiles,
  type LoadedBook,
} from '../../src/engine/host/loadBook';
import { solveBook, type SolverResult } from '../../src/engine/host/solver';
import { storySchema } from '../../src/engine/schema';
import { resetEnginesForTest } from '../../src/engine/host/registry';

const readJson = (dir: string, name: string): unknown =>
  JSON.parse(readFileSync(join(dir, name), 'utf8').replace(/^\uFEFF/, ''));

export const isCombinedBook = (dir: string): boolean => existsSync(join(dir, 'chapters.json'));

/** Fejezetes könyv beolvasása könyvtárból (a fejezetfájlok a chapters.json alapján). */
export function readBookFiles(dir: string): BookFiles {
  const chapters = readJson(dir, 'chapters.json') as { chapters: Array<{ file: string }> };
  return {
    manifest: readJson(dir, 'manifest.json') as BookFiles['manifest'],
    heroes: existsSync(join(dir, 'heroes.json')) ? readJson(dir, 'heroes.json') : [],
    items: existsSync(join(dir, 'items.json')) ? readJson(dir, 'items.json') : [],
    chapters,
    files: Object.fromEntries(chapters.chapters.map((c) => [c.file, readJson(dir, c.file)])),
  };
}

/**
 * A feladványok válaszai: opcionális `answers.json` (`{ "<puzzleId>": "válasz" }`), amely NEM kerül
 * a kiadott tartalomba. Nélküle a megoldó a feladványokat megoldhatatlannak tekinti.
 */
export function readAnswers(dir: string): (id: string) => string | string[] | undefined {
  const file = join(dir, 'answers.json');
  const map = existsSync(file)
    ? (readJson(dir, 'answers.json') as Record<string, string | string[]>)
    : {};
  return (id) => map[id];
}

/** Szerzői végigjátszás (`walkthrough.json`, nem kerül a csomagba): lépések és a várt befejezés. */
export interface Walkthrough {
  ending: string;
  steps: Array<Record<string, unknown> & { type: string }>;
}

export function readWalkthrough(dir: string): Walkthrough | undefined {
  const file = join(dir, 'walkthrough.json');
  return existsSync(file) ? (readJson(dir, 'walkthrough.json') as Walkthrough) : undefined;
}

/**
 * Végigjátszás lejátszása a gazdán. A `waitUntil` álakció a város `wait` akcióival telíti az időt a megadott
 * percig (a legkisebb felkínált várakozással, hogy pontos legyen).
 */
export function replayWalkthrough(loaded: LoadedBook, walkthrough: Walkthrough, seed = 1) {
  let host = startBook(loaded.book, initialBookCore(loaded), seed);
  const log: string[] = [];
  for (const [i, step] of walkthrough.steps.entries()) {
    if (step.type === 'waitUntil') {
      const target = Number(step.time);
      for (let guard = 0; (host.game.core.clock ?? 0) < target && guard < 500; guard++) {
        const left = target - (host.game.core.clock ?? 0);
        const waits = hostActions(loaded.book, host)
          .map((a) => a.action)
          .filter((a) => a.type === 'wait')
          .map((a) => Number(a.minutes))
          .sort((a, b) => a - b);
        if (!waits.length) throw new Error(`${i}. lépés: itt nem lehet várni.`);
        const minutes = [...waits].reverse().find((m) => m <= left) ?? waits[0];
        const before = host.game.core.counters;
        host = dispatchHostAction(loaded.book, host, {
          chapterId: host.game.book.chapterId,
          action: { type: 'wait', minutes },
        }).host;
        // Hurok-újraindulás közben az óra visszaáll: ilyenkor a várakozás véget ér.
        if (JSON.stringify(before) !== JSON.stringify(host.game.core.counters)) break;
      }
      continue;
    }
    try {
      host = dispatchHostAction(loaded.book, host, {
        chapterId: host.game.book.chapterId,
        action: step,
      }).host;
    } catch (error) {
      throw new Error(
        `${i}. lépés (${JSON.stringify(step)}) sikertelen: ${error instanceof Error ? error.message : error}`,
        { cause: error },
      );
    }
    log.push(`${i}: ${host.game.core.clock ?? '-'}`);
  }
  return { host, log };
}

export interface BookReport {
  loaded: LoadedBook;
  solver: SolverResult | null;
  /** A végigjátszás eredménye (ha van `walkthrough.json`). */
  walkthrough?: { ending: string | null; expected: string };
  /** A story fejezetekben deklarált, de a megoldó által el nem ért befejezések. */
  unreachedEndings: string[];
  problems: string[];
}

export function checkBook(
  files: BookFiles,
  answers: (id: string) => string | string[] | undefined,
  walkthrough?: Walkthrough,
): BookReport {
  resetEnginesForTest();
  registerBuiltinEngines();
  const loaded = loadBook(files);
  const problems = loaded.errors.map((e) => `${e.path}: ${e.message}`);
  if (problems.length) return { loaded, solver: null, unreachedEndings: [], problems };
  const solver = solveBook(loaded.book, initialBookCore(loaded), { answers });
  const declared = Object.values(loaded.book.chapters)
    .filter((c) => c.engine === 'story')
    .flatMap((c) =>
      storySchema
        .parse(c.def)
        .nodes.filter((n) => n.kind === 'ending')
        .map((n) => n.id),
    );
  const unreachedEndings = [...new Set(declared)]
    .filter((id) => !solver.endings.includes(id))
    .sort();
  let walked: BookReport['walkthrough'];
  if (walkthrough) {
    try {
      const { host } = replayWalkthrough(loaded, walkthrough);
      walked = { ending: host.game.book.endingId, expected: walkthrough.ending };
    } catch (error) {
      problems.push(`Végigjátszás: ${error instanceof Error ? error.message : error}`);
      walked = { ending: null, expected: walkthrough.ending };
    }
    if (walked.ending !== walked.expected)
      problems.push(`A végigjátszás befejezése „${walked.ending}", a várt „${walked.expected}".`);
  }
  if (solver.status === 'unsolvable') problems.push('A megoldó szerint a könyv nem megoldható.');
  // Nagy állapottérnél a sikeres végigjátszás a megoldhatóság bizonyítéka.
  if (solver.status === 'inconclusive' && !(walked && walked.ending === walked.expected))
    problems.push('A megoldó állapotkerete kevés: az eredmény nem megbízható.');
  for (const s of solver.stuck)
    problems.push(
      `Elakadási állapot (${s.path.length} lépés után): ${s.path.map((p) => JSON.stringify(p.action)).join(' → ')}`,
    );
  return { loaded, solver, unreachedEndings, problems, ...(walked ? { walkthrough: walked } : {}) };
}

export interface BookSimReport {
  runs: number;
  endings: Record<string, number>;
  deadlocks: number;
  averageSteps: number;
}

/** Véletlen botos szimuláció a gazdán át (determinisztikus mag). Feladványt a megadott válasszal próbál. */
export function simulateBook(
  loaded: LoadedBook,
  answers: (id: string) => string | string[] | undefined,
  runs: number,
  baseSeed = 2026,
  maxSteps = 400,
): BookSimReport {
  const endings: Record<string, number> = {};
  let deadlocks = 0;
  let steps = 0;
  for (let r = 0; r < runs; r++) {
    let host = startBook(loaded.book, initialBookCore(loaded), baseSeed + r);
    let n = 0;
    let pick = (baseSeed + r) >>> 0;
    for (; n < maxSteps; n++) {
      const actions = hostActions(loaded.book, host);
      if (!actions.length) break;
      pick = (Math.imul(pick, 1664525) + 1013904223) >>> 0;
      const listed = actions[pick % actions.length];
      const a = listed.action as { type: string; puzzleId?: string };
      const action =
        a.type === 'input'
          ? {
              ...listed,
              action: { ...a, value: pick % 2 === 0 ? (answers(a.puzzleId!) ?? '0') : '0' },
            }
          : listed;
      try {
        host = dispatchHostAction(loaded.book, host, action as never).host;
      } catch {
        continue;
      }
      if (host.game.book.endingId !== null) break;
    }
    steps += n;
    const end = host.game.book.endingId;
    if (end === null) deadlocks++;
    else endings[end] = (endings[end] ?? 0) + 1;
  }
  return { runs, endings, deadlocks, averageSteps: Math.round(steps / runs) };
}

/** Nehézségi riport a nyomozás fejezetekhez (PLAN_NEWTYPES.md 5.). */
export function deductionReport(loaded: LoadedBook): string[] {
  const lines: string[] = [];
  const deadlines = loaded.book.clock?.deadlines ?? [];
  for (const [id, chapter] of Object.entries(loaded.book.chapters)) {
    if (chapter.engine !== 'deduction') continue;
    const def = chapter.def as DeductionDef;
    const topics = def.persons.flatMap((p) => p.topics);
    const statements = topics.flatMap((t) => t.statements);
    const lies = statements.filter((s) => s.lie).length;
    const routes = def.board.questions.map((q) => q.support?.length ?? 0);
    lines.push(
      `Nyomozás „${id}": ${def.persons.length} személy, ${topics.length} téma, ${statements.length} állítás (${lies} hazugság), ` +
        `${def.evidence.length} bizonyíték, ${def.syntheses.length} összevetés, ${def.contradictions.length} szembesítés, ` +
        `${def.board.questions.length} táblakérdés (bizonyítékutak: ${routes.join('/')}), ${def.hints?.length ?? 0} súgó, ` +
        `${def.days?.length ?? 0} nap, ${deadlines.length} határidő a könyvben.`,
    );
  }
  return lines;
}
