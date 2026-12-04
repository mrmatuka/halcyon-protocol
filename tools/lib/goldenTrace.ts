import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  applyChoice,
  canUseCardOnChoice,
  createInitialState,
  getAvailableChoices,
  useHealCard as applyHealCard,
} from '../../src/engine/story/engine';
import { createRng, nextUint32 } from '../../src/engine/core/rng';
import { heroesSchema, itemsSchema, storySchema, type GameState } from '../../src/engine/schema';
import type { Content } from '../../src/engine/story/validate';

/**
 * E1.1 – Arany teszt: a motor viselkedésének rögzítése a refaktor (E1–E3) előtt.
 *
 * A végigjátszás szándékosan **nem** a `tools/lib/simulator.ts`-t használja, mert az maga is a
 * refaktor tárgya. Csak a motor nyilvános függvényeit hívja, és egy kis, saját botot tartalmaz.
 * A rögzített adat a játék **szemantikáját** írja le (útvonal, dobások, tulajdonságok, tárgyak,
 * flagek), nem a `GameState` nyers alakját, így az E2 állapotmodell-váltása után is ugyanez a
 * pillanatkép használható egy illesztőn (adapteren) keresztül.
 */

export type GoldenStrategy = 'random' | 'first' | 'last';

export interface GoldenRun {
  strategy: GoldenStrategy;
  heroId: string;
  seed: string;
  steps: number;
  /** A befejezés azonosítója, vagy `"DEADLOCK"` / `"STEP_LIMIT"`. */
  endingId: string;
  /** A játék RNG állapota a végén. */
  rng: number;
  /** Az összes lépés (választás, próba, utóállapot, RNG) kanonikus JSON-jának SHA-256 lenyomata. */
  digest: string;
}

export interface GoldenBook {
  bookId: string;
  /** A betöltött tartalom (hősök, tárgyak, történet) lenyomata: ha változik, újra kell rögzíteni. */
  contentDigest: string;
  runs: GoldenRun[];
}

export const GOLDEN_RANDOM_RUNS_PER_HERO = 25;
export const GOLDEN_STEP_LIMIT = 400;

/** Rekurzívan kulcs szerint rendezett JSON: a kulcssorrend nem számít a lenyomatban. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.fromEntries(
        Object.entries(v as Record<string, unknown>).sort(([a], [b]) =>
          a < b ? -1 : a > b ? 1 : 0,
        ),
      );
    }
    return v;
  });
}

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

/** A játékállapot szemantikus vetülete: ez kerül a lenyomatba. */
export function project(state: GameState) {
  return {
    nodeId: state.nodeId,
    stats: state.stats,
    maxHp: state.maxHp,
    items: state.items,
    flags: state.flags,
    cardUsed: state.cardUsed,
    endingId: state.endingId,
  };
}

export function loadBookContent(bookId: string, root = 'adventures'): Content {
  const read = (file: string): unknown =>
    JSON.parse(readFileSync(join(root, bookId, file), 'utf8'));
  return {
    heroes: heroesSchema.parse(read('heroes.json')),
    items: itemsSchema.parse(read('items.json')),
    story: storySchema.parse(read('nodes.json')),
  };
}

/** A story (`nodes.json`) könyvek; a fejezetes könyveket a saját végigjátszás-tesztjeik őrzik. */
export function listBookIds(root = 'adventures'): string[] {
  return readdirSync(root, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        !entry.name.startsWith('_') &&
        existsSync(join(root, entry.name, 'nodes.json')),
    )
    .map((entry) => entry.name)
    .sort();
}

export function contentDigest(content: Content): string {
  return sha256(canonicalJson(content));
}

export function traceRun(
  content: Content,
  heroId: string,
  strategy: GoldenStrategy,
  seed: string,
): GoldenRun {
  const hero = content.heroes.find((h) => h.id === heroId);
  if (!hero) throw new Error(`Ismeretlen hős: ${heroId}`);
  const hasHeal = hero.card.options.some((o) => o.type === 'heal');
  const sceneIds = new Set(content.story.nodes.filter((n) => n.kind === 'scene').map((n) => n.id));

  let state = createInitialState(content, heroId);
  let rng = createRng(seed);
  let botRng = createRng(`bot:${seed}`);
  const hash = createHash('sha256');
  let steps = 0;
  let outcome: string | null = null;

  while (state.endingId === null) {
    if (steps >= GOLDEN_STEP_LIMIT) {
      outcome = 'STEP_LIMIT';
      break;
    }

    // Gyógyító kártya: a véletlen botnál érmedobással, alacsony életerő esetén.
    if (
      strategy === 'random' &&
      hasHeal &&
      !state.cardUsed &&
      state.stats.eletero <= 6 &&
      sceneIds.has(state.nodeId)
    ) {
      const coin = nextUint32(botRng);
      botRng = coin.rng;
      if (coin.value % 2 === 0) {
        state = applyHealCard(content, state);
        hash.update(canonicalJson({ heal: project(state) }));
      }
    }

    const available = getAvailableChoices(content, state);
    if (available.length === 0) {
      outcome = 'DEADLOCK';
      break;
    }

    let choice = available[0];
    let useCard = false;
    if (strategy === 'random') {
      const pick = nextUint32(botRng);
      choice = available[pick.value % available.length];
      const coin = nextUint32(pick.rng);
      botRng = coin.rng;
      useCard = canUseCardOnChoice(content, state, choice.id) && coin.value % 2 === 0;
    } else if (strategy === 'last') {
      choice = available[available.length - 1];
      useCard = canUseCardOnChoice(content, state, choice.id);
    }

    const result = applyChoice(content, state, choice.id, rng, { useCard });
    state = result.state;
    rng = result.rng;
    steps++;
    hash.update(
      canonicalJson({
        choice: choice.id,
        useCard,
        check: result.checkResult,
        after: project(state),
        rng,
      }),
    );
  }

  return {
    strategy,
    heroId,
    seed,
    steps,
    endingId: outcome ?? state.endingId ?? 'UNKNOWN',
    rng,
    digest: hash.digest('hex').slice(0, 32),
  };
}

/** Egy könyv teljes arany-futásainak listája (a rögzítés és az ellenőrzés közös terve). */
export function goldenPlan(
  content: Content,
): { strategy: GoldenStrategy; heroId: string; seed: string }[] {
  const plan: { strategy: GoldenStrategy; heroId: string; seed: string }[] = [];
  for (const hero of content.heroes) {
    for (let i = 0; i < GOLDEN_RANDOM_RUNS_PER_HERO; i++) {
      plan.push({ strategy: 'random', heroId: hero.id, seed: `golden:random:${hero.id}:${i}` });
    }
    plan.push({ strategy: 'first', heroId: hero.id, seed: `golden:first:${hero.id}` });
    plan.push({ strategy: 'last', heroId: hero.id, seed: `golden:last:${hero.id}` });
  }
  return plan;
}

export function recordBook(bookId: string, root = 'adventures'): GoldenBook {
  const content = loadBookContent(bookId, root);
  return {
    bookId,
    contentDigest: contentDigest(content),
    runs: goldenPlan(content).map(({ strategy, heroId, seed }) =>
      traceRun(content, heroId, strategy, seed),
    ),
  };
}
