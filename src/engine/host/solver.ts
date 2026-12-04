import {
  dispatchHostAction,
  hostActions,
  startBook,
  type Book,
  type HostAction,
  type HostState,
} from './host';
import type { CoreState } from '../state/gameStateV2';

/**
 * Állapottér-kereső megoldó (docs/exploration-spec.md 10.2). Szélességi keresés a gazda akcióin.
 * - Az rng nem része az állapotnak; a próbákat több rng-mintával járja be (siker és kudarc ág is).
 * - A feladvány-bevitelhez a helyes választ a `answers` adja; ezen kívül egy rossz bevitelt is kipróbál.
 * - Az óra nem része a lenyomatnak, amíg a határidők a gazdában nincsenek megvalósítva.
 */

export interface SolverOptions {
  seed?: number | string;
  /** Állapotkeret; túllépésnél az eredmény `inconclusive`. */
  maxStates?: number;
  /** A feladványok helyes válasza (nem kerül a repóba). Hiányzó válasz: a feladvány nem oldható meg. */
  answers?: (puzzleId: string) => string | string[] | undefined;
  /** Hány rng-mintával keresi a próba másik kimenetét. */
  rollSamples?: number;
  /** Hány szemléltető elakadási állapotot írjon ki. */
  stuckExamples?: number;
}

export interface SolverResult {
  status: 'solvable' | 'unsolvable' | 'inconclusive';
  /** A legrövidebb út egy nem-halál befejezésig (üres, ha nincs). */
  witness: HostAction[];
  endings: string[];
  /** Olyan elérhető állapotok, amelyekből nincs út befejezésig (csak teljes bejárásnál). */
  stuck: Array<{ path: HostAction[] }>;
  states: number;
}

const WRONG_INPUT = '__rossz_bevitel__';

function normalizeCore(core: CoreState) {
  const { clock: _clock, ...rest } = core;
  void _clock;
  return rest;
}

function keyOf(def: Book, host: HostState): string {
  const { book, core } = host.game;
  const chapters = Object.fromEntries(
    Object.entries(book.chapters)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([id, env]) => {
        const state = env.state as Record<string, unknown>;
        if (state && typeof state === 'object' && 'puzzles' in state) {
          const puzzles = Object.fromEntries(
            Object.entries(
              state.puzzles as Record<string, { attempts: number; hints: number; solved: boolean }>,
            )
              .sort(([a], [b]) => (a < b ? -1 : 1))
              .map(([pid, p]) => [
                pid,
                { a: p.attempts > 0 ? 1 : 0, h: p.hints > 0 ? 1 : 0, s: p.solved },
              ]),
          );
          return [id, { ...env, state: { ...state, puzzles } }];
        }
        return [id, env];
      }),
  );
  return JSON.stringify([
    normalizeCore(core),
    // Az óra nyers értéke helyett a már átlépett határidők száma (véges állapottér).
    (def.clock?.deadlines ?? []).filter((d) => (core.clock ?? 0) >= d.at).length,
    book.chapterId,
    chapters,
    [...book.visited].sort(),
    book.endingId,
  ]);
}

export function solveBook(book: Book, core: CoreState, options: SolverOptions = {}): SolverResult {
  const maxStates = options.maxStates ?? 200_000;
  const samples = options.rollSamples ?? 48;
  const root = startBook(book, core, options.seed ?? 1);
  const rootKey = keyOf(book, root);

  interface SearchNode {
    host: HostState;
    parent: string | null;
    via: HostAction | null;
    depth: number;
  }
  const nodes = new Map<string, SearchNode>();
  const edges = new Map<string, Set<string>>();
  nodes.set(rootKey, { host: root, parent: null, via: null, depth: 0 });
  const queue: string[] = [rootKey];
  let inconclusive = false;

  const successors = (host: HostState): Array<{ action: HostAction; next: HostState }> => {
    const out: Array<{ action: HostAction; next: HostState }> = [];
    for (const listed of hostActions(book, host)) {
      const a = listed.action as { type: string; puzzleId?: string; value?: unknown };
      const variants: HostAction[] = [];
      if (a.type === 'input') {
        const answer = options.answers?.(a.puzzleId!);
        if (answer !== undefined) variants.push({ ...listed, action: { ...a, value: answer } });
        variants.push({ ...listed, action: { ...a, value: WRONG_INPUT } });
      } else variants.push(listed);
      for (const action of variants) {
        const seen = new Set<string>();
        let sawCheck = false;
        let sawBothOutcomes = false;
        for (let s = 0; s < (sawCheck ? samples : 1); s++) {
          const withRng: HostState = { ...host, rng: (host.rng + s * 2654435761) >>> 0 };
          let result;
          try {
            result = dispatchHostAction(book, withRng, action);
          } catch {
            break;
          }
          if (result.events.some((e) => e.type === 'check')) sawCheck = true;
          const k = keyOf(book, result.host);
          if (!seen.has(k)) {
            seen.add(k);
            out.push({ action, next: { ...result.host, rng: host.rng } });
          }
          if (sawCheck && seen.size >= 2) sawBothOutcomes = true;
          if (sawBothOutcomes) break;
        }
      }
    }
    return out;
  };

  while (queue.length) {
    const key = queue.shift()!;
    const node = nodes.get(key)!;
    edges.set(key, new Set());
    if (node.host.game.book.endingId !== null) continue;
    for (const { action, next } of successors(node.host)) {
      const nk = keyOf(book, next);
      edges.get(key)!.add(nk);
      if (!nodes.has(nk)) {
        if (nodes.size >= maxStates) {
          inconclusive = true;
          continue;
        }
        nodes.set(nk, { host: next, parent: key, via: action, depth: node.depth + 1 });
        queue.push(nk);
      }
    }
  }

  const pathTo = (key: string): HostAction[] => {
    const path: HostAction[] = [];
    for (let cur: string | null = key; cur;) {
      const n: SearchNode = nodes.get(cur)!;
      if (n.via) path.unshift(n.via);
      cur = n.parent;
    }
    return path;
  };

  const death = book.view.deathEndingId;
  const endingKeys = [...nodes].filter(([, n]) => n.host.game.book.endingId !== null);
  const endings = [...new Set(endingKeys.map(([, n]) => n.host.game.book.endingId!))].sort();
  const good = endingKeys
    .filter(([, n]) => n.host.game.book.endingId !== death)
    .sort((a, b) => a[1].depth - b[1].depth)[0];

  // Elakadás: nem végállapot, amelyből a befejezéshez nincs út (csak teljes bejárásnál megbízható).
  const stuck: SolverResult['stuck'] = [];
  if (!inconclusive) {
    const reverse = new Map<string, string[]>();
    for (const [from, tos] of edges)
      for (const to of tos) reverse.set(to, [...(reverse.get(to) ?? []), from]);
    const canEnd = new Set(endingKeys.map(([k]) => k));
    const stack = [...canEnd];
    while (stack.length) {
      const cur = stack.pop()!;
      for (const prev of reverse.get(cur) ?? [])
        if (!canEnd.has(prev)) {
          canEnd.add(prev);
          stack.push(prev);
        }
    }
    for (const k of nodes.keys()) {
      if (canEnd.has(k)) continue;
      stuck.push({ path: pathTo(k) });
    }
    stuck.sort((a, b) => a.path.length - b.path.length);
  }

  return {
    status: good ? 'solvable' : inconclusive ? 'inconclusive' : 'unsolvable',
    witness: good ? pathTo(good[0]) : [],
    endings,
    stuck: stuck.slice(0, options.stuckExamples ?? 3),
    states: nodes.size,
  };
}
