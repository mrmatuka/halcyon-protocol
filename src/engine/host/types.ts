import type { RngState } from '../core/rng';
import type { CheckResult } from '../core/checks';
import type { Hero, Item } from '../schema';
import type { CoreState } from '../state/gameStateV2';
import type { ContentError } from '../story/validate';

/** docs/engine-architecture.md 5. pont: a fejezetmotorok szerződése. */
export type Id = string;
export type { ContentError };

export type EngineEvent =
  | { type: 'check'; result: CheckResult }
  | { type: 'itemGained' | 'itemLost'; itemId: Id }
  | { type: 'clueGained'; clueId: Id }
  | { type: 'counterChanged'; counter: Id; from: number; to: number }
  | { type: 'unlocked'; target: string }
  | { type: 'message'; text: { hu: string; en?: string } }
  | { type: 'clock'; from: number; to: number }
  | { type: 'deadline'; id: Id }
  | { type: 'loopReset'; count: number }
  | { type: 'puzzleAttempt'; puzzleId: Id; correct: boolean; attemptsLeft?: number };

export type ChapterExit =
  { kind: 'goToChapter'; chapterId: Id; entry?: Id } | { kind: 'ending'; endingId: Id };

export interface StepResult<State> {
  core: CoreState;
  state: State;
  rng: RngState;
  events: EngineEvent[];
  exit?: ChapterExit;
}

/** A könyv közös, fejezetfüggetlen tartalma, amelyet a motorok olvashatnak. */
export interface BookView {
  heroes: readonly Hero[];
  items: readonly Item[];
  /** Könyvszintű halál-befejezés (karakter modullal). */
  deathEndingId?: Id;
}

export interface BookContext extends BookView {
  /** A könyv fejezetei (a `chapter:` célok ellenőrzéséhez). */
  chapterIds?: readonly Id[];
  /** Van-e óra modul a könyvben (hiányában az óra-használat validátor-hiba). */
  hasClock?: boolean;
}

export interface EnterContext {
  core: CoreState;
  entry?: Id;
  view: BookView;
}

export interface ChapterEngine<Def, State, Action extends { type: string }> {
  readonly id: string;
  readonly version: number;
  parseDefinition(raw: unknown): Def;
  parseState(raw: unknown, savedVersion: number): State;
  validate(def: Def, book: BookContext): ContentError[];
  enter(def: Def, ctx: EnterContext, saved?: State): { state: State; core: CoreState };
  /** Ha a belépés/állapot már befejezés (pl. `chapter:vege#szabadulas`), a befejezés azonosítója. */
  endingOf?(def: Def, state: State): Id | null;
  getActions(def: Def, core: CoreState, state: State, view: BookView): Action[];
  applyAction(
    def: Def,
    core: CoreState,
    state: State,
    action: Action,
    rng: RngState,
    view: BookView,
  ): StepResult<State>;
  describe(def: Def, state: State): { title: string; place?: string };
  /**
   * Időhurok: a fejezet újraindulás utáni állapota (pl. a hurkokon átívelő jegyzetek). `undefined`: friss belépés.
   */
  onLoopReset?(def: Def, state: State): State | undefined;
  /** Az útvonalba kerülő azonosító (story: csomópont, exploration: helyszín). A gazda ezzel építi a `route`-ot. */
  routeId(state: State): Id;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyChapterEngine = ChapterEngine<any, any, any>;
