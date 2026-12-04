import type { ClockDeclaration } from '../chapters';
import type { CounterBounds } from '../core/declarations';
import { applyEffects } from '../core/effects';
import { createRng, type RngState } from '../core/rng';
import type { BookState, CoreState, GameStateV2, Snapshot } from '../state/gameStateV2';
import { getEngine } from './registry';
import type { BookView, EngineEvent, Id } from './types';

/** Könyvszintű gazda (docs/engine-architecture.md 5.4). Tiszta, determinisztikus. */

export interface BookChapter {
  engine: string;
  def: unknown;
}

export interface Book {
  start: Id;
  /** Kezdő belépési pont (opcionális). */
  startEntry?: Id;
  chapters: Readonly<Record<Id, BookChapter>>;
  view: BookView;
  counters?: Readonly<Record<Id, CounterBounds>>;
  /** Óra modul (manifest `clock`); az óra állása abszolút percekben a `core.clock`-ban. */
  clock?: ClockDeclaration;
}

export interface HostState {
  game: GameStateV2;
  rng: RngState;
}

export interface HostAction {
  chapterId: Id;
  action: { type: string } & Record<string, unknown>;
}

const TIMELINE_LIMIT = 250;

function chapterOf(book: Book, id: Id): BookChapter {
  const chapter = book.chapters[id];
  if (!chapter) throw new Error(`Ismeretlen fejezet: „${id}".`);
  return chapter;
}

/** `chapter:<id>[#<entry>]` → fejezet és belépési pont. */
export function parseChapterTarget(target: string): { chapterId: Id; entry?: Id } | null {
  const m = /^chapter:([a-z][a-z0-9_]*)(?:#([a-z][a-z0-9_]*))?$/.exec(target);
  return m ? { chapterId: m[1], ...(m[2] ? { entry: m[2] } : {}) } : null;
}

/** A játék kezdete: belépés a kezdőfejezetbe a megadott közös maggal. */
export function startBook(book: Book, core: CoreState, seed: number | string): HostState {
  const chapter = chapterOf(book, book.start);
  const engine = getEngine(chapter.engine);
  const startCore: CoreState =
    book.clock && core.clock === undefined ? { ...core, clock: book.clock.start } : core;
  const entered = engine.enter(chapter.def, {
    core: startCore,
    entry: book.startEntry,
    view: book.view,
  });
  const routeId = engine.routeId(entered.state);
  return {
    rng: createRng(seed),
    game: {
      core: entered.core,
      book: {
        chapterId: book.start,
        chapters: { [book.start]: { engine: engine.id, v: engine.version, state: entered.state } },
        visited: [],
        endingId: engine.endingOf?.(chapter.def, entered.state) ?? null,
        route: { segments: [{ chapterId: book.start, ids: [routeId] }], partial: false },
      },
    },
  };
}

function currentState(book: Book, game: GameStateV2) {
  const chapter = chapterOf(book, game.book.chapterId);
  const engine = getEngine(chapter.engine);
  const envelope = game.book.chapters[game.book.chapterId];
  return { chapter, engine, state: engine.parseState(envelope.state, envelope.v) };
}

/** A jelenleg elérhető akciók (a UI ezt rajzolja ki). Befejezett játékban nincs akció. */
export function hostActions(book: Book, host: HostState): HostAction[] {
  if (host.game.book.endingId !== null) return [];
  const { engine, chapter, state } = currentState(book, host.game);
  return engine
    .getActions(chapter.def, host.game.core, state, book.view)
    .map((action: HostAction['action']) => ({ chapterId: host.game.book.chapterId, action }));
}

function routeLength(route: BookState['route']): number {
  return route ? route.segments.reduce((n, s) => n + s.ids.length, 0) : 1;
}

function appendRoute(route: BookState['route'], chapterId: Id, id: Id): BookState['route'] {
  const segments = route ? route.segments.map((s) => ({ ...s, ids: [...s.ids] })) : [];
  const last = segments[segments.length - 1];
  if (last && last.chapterId === chapterId) {
    if (last.ids[last.ids.length - 1] !== id) last.ids.push(id);
  } else {
    segments.push({ chapterId, ids: [id] });
  }
  return { segments, partial: route?.partial ?? false };
}

/**
 * Egy játékosi döntés feldolgozása. Sorrend: akció → halál-ellenőrzés → kilépés (fejezetváltás/befejezés)
 * → útvonal és idővonal → `endingId`. (Az óra és a határidők az Exploration motorral érkeznek, E4.)
 */
export function dispatchHostAction(
  book: Book,
  host: HostState,
  hostAction: HostAction,
): { host: HostState; events: EngineEvent[] } {
  const { game } = host;
  if (game.book.endingId !== null) throw new Error('A játék már befejeződött.');
  if (hostAction.chapterId !== game.book.chapterId) {
    throw new Error(
      `Elavult akció: a(z) „${hostAction.chapterId}" fejezet már nem az aktuális („${game.book.chapterId}").`,
    );
  }
  const { chapter, engine, state } = currentState(book, game);
  const step = engine.applyAction(
    chapter.def,
    game.core,
    state,
    hostAction.action,
    host.rng,
    book.view,
  );

  let core: CoreState = step.core;
  let exit = step.exit;
  const events: EngineEvent[] = [...step.events];
  // Határidők: az óra átlépte az `at` értéket (növekvő `at`, azonos értéknél deklarációs sorrend), pontosan egyszer.
  const clockBefore = game.core.clock;
  if (book.clock && clockBefore !== undefined && core.clock !== undefined) {
    const crossed = book.clock.deadlines
      .map((d, i) => ({ d, i }))
      .filter(({ d }) => clockBefore < d.at && d.at <= core.clock!)
      .sort((a, b) => a.d.at - b.d.at || a.i - b.i);
    for (const { d } of crossed) {
      core = applyEffects(core, d.effects) as CoreState;
      events.push({ type: 'deadline', id: d.id });
      if (d.exit && exit?.kind !== 'ending')
        exit =
          d.exit.type === 'ending'
            ? { kind: 'ending', endingId: d.exit.endingId }
            : {
                kind: 'goToChapter',
                chapterId: d.exit.chapterId,
                ...(d.exit.entry ? { entry: d.exit.entry } : {}),
              };
    }
  }
  // A halál mindig felülír mindent, beleértve a fejezetváltási kérést is.
  const deathId = book.view.deathEndingId;
  if (deathId !== undefined && core.stats !== undefined && core.stats.eletero <= 0) {
    exit = { kind: 'ending', endingId: deathId };
  }

  const chapters: BookState['chapters'] = {
    ...game.book.chapters,
    [game.book.chapterId]: { engine: engine.id, v: engine.version, state: step.state },
  };
  let chapterId = game.book.chapterId;
  let visited = game.book.visited;
  let route = game.book.route;
  let endingId: Id | null = null;
  let target = engine.routeId(step.state);

  if (exit?.kind === 'goToChapter') {
    const next = chapterOf(book, exit.chapterId);
    const nextEngine = getEngine(next.engine);
    const envelope = chapters[exit.chapterId];
    // Story fejezetnél a visszatérés a megadott pontra ugrik; más motornál a mentett állapot folytatódik.
    const saved =
      envelope && nextEngine.id !== 'story'
        ? nextEngine.parseState(envelope.state, envelope.v)
        : undefined;
    const entered = nextEngine.enter(next.def, { core, entry: exit.entry, view: book.view }, saved);
    core = entered.core;
    visited = visited.includes(chapterId) ? visited : [...visited, chapterId];
    chapterId = exit.chapterId;
    chapters[chapterId] = { engine: nextEngine.id, v: nextEngine.version, state: entered.state };
    target = `chapter:${exit.chapterId}${exit.entry ? `#${exit.entry}` : ''}`;
    route = appendRoute(route, chapterId, nextEngine.routeId(entered.state));
    endingId = nextEngine.endingOf?.(next.def, entered.state) ?? null;
  } else {
    route = appendRoute(route, chapterId, engine.routeId(step.state));
    if (exit?.kind === 'ending') endingId = exit.endingId;
  }

  let timeline = game.timeline;
  if (engine.id === 'story') {
    // S5: csak story választásokra rögzítünk visszalépési pontot.
    const beforeCore: Record<string, unknown> = { ...game.core };
    delete beforeCore.customHero;
    const before: Snapshot = {
      core: beforeCore as Snapshot['core'],
      chapterId: game.book.chapterId,
      chapters: game.book.chapters,
      visited: game.book.visited,
    };
    const check = step.events.find((e) => e.type === 'check');
    const outcome: 'success' | 'failure' | 'chosen' =
      check && check.type === 'check' ? (check.result.success ? 'success' : 'failure') : 'chosen';
    const choiceId = String(hostAction.action.choiceId ?? hostAction.action.type);
    timeline = [
      ...(game.timeline ?? []),
      {
        before,
        rng: host.rng,
        routeLength: routeLength(game.book.route),
        choiceId,
        target,
        outcome,
      },
    ].slice(-TIMELINE_LIMIT);
  }

  return {
    events,
    host: {
      rng: step.rng,
      game: {
        ...game,
        core,
        book: { chapterId, chapters, visited, endingId, ...(route ? { route } : {}) },
        ...(timeline ? { timeline } : {}),
      },
    },
  };
}

function truncateRoute(route: BookState['route'], length: number): BookState['route'] {
  if (!route) return route;
  const segments: NonNullable<BookState['route']>['segments'] = [];
  let left = length;
  for (const seg of route.segments) {
    if (left <= 0) break;
    const ids = seg.ids.slice(0, left);
    left -= ids.length;
    segments.push({ ...seg, ids });
  }
  return { segments, partial: route.partial };
}

/**
 * A képességkártya újradobása egy korábbi, sikertelen story-próbán: visszaáll a próba előtti állapotra
 * (a mentett rng-gel), és ugyanazt a választást a kártyával újra végrehajtja. `null`, ha nem lehetséges
 * (nincs ilyen lépés, nem kudarc, a kártya nem használható). Tiszta, determinisztikus.
 */
export function rerollWithCard(
  book: Book,
  host: HostState,
  index: number,
): { host: HostState; events: EngineEvent[] } | null {
  const { game } = host;
  const step = game.timeline?.[index];
  if (!step || step.outcome !== 'failure') return null;
  const snap = step.before;
  const base: HostState = {
    rng: step.rng,
    game: {
      ...game,
      core: { ...snap.core, ...(game.core.customHero ? { customHero: game.core.customHero } : {}) },
      book: {
        chapterId: snap.chapterId,
        chapters: snap.chapters,
        visited: snap.visited,
        endingId: null,
        ...(game.book.route ? { route: truncateRoute(game.book.route, step.routeLength) } : {}),
      },
      timeline: (game.timeline ?? []).slice(0, index),
    },
  };
  try {
    return dispatchHostAction(book, base, {
      chapterId: snap.chapterId,
      action: { type: 'choose', choiceId: step.choiceId, useCard: true },
    });
  } catch {
    return null;
  }
}
