import type { ContentError } from '../story/validate';
import type { ExploreCondition, ExploreEffect, ExplorationDef, Shape } from './schema';

/** Hivatkozás-validátor az exploration fejezetekhez (docs/exploration-spec.md 10.1). */

export interface ExploreBookInfo {
  itemIds: readonly string[];
  /** A könyv fejezetei; nélküle a `goToChapter` hivatkozás nem ellenőrizhető. */
  chapterIds?: readonly string[];
  hasClock: boolean;
  hasCharacter: boolean;
}

export interface ExploreValidation {
  errors: ContentError[];
  warnings: ContentError[];
}

const rectOf = (s: Shape) => {
  if (s.type === 'rect') return { x: s.x, y: s.y, w: s.w, h: s.h };
  const xs = s.points.map((p) => p[0]);
  const ys = s.points.map((p) => p[1]);
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys),
  };
};
const overlaps = (a: Shape, b: Shape) => {
  const p = rectOf(a);
  const q = rectOf(b);
  return p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
};

export function validateExploration(def: ExplorationDef, book: ExploreBookInfo): ExploreValidation {
  const errors: ContentError[] = [];
  const warnings: ContentError[] = [];
  const err = (path: string, message: string) => errors.push({ path, message });
  const warn = (path: string, message: string) => warnings.push({ path, message });

  const uniq = (ids: string[], path: string, label: string) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) err(path, `A(z) „${id}" ${label} azonosító többször szerepel.`);
      seen.add(id);
    }
  };
  uniq(
    def.locations.map((l) => l.id),
    'locations',
    'helyszín',
  );
  uniq(
    def.objects.map((o) => o.id),
    'objects',
    'objektum',
  );
  uniq(
    def.puzzles.map((p) => p.id),
    'puzzles',
    'feladvány',
  );
  uniq(
    def.combinations.map((c) => c.id),
    'combinations',
    'kombináció',
  );

  const locations = new Set(def.locations.map((l) => l.id));
  const objects = new Map(def.objects.map((o) => [o.id, o]));
  const puzzles = new Set(def.puzzles.map((p) => p.id));
  const items = new Set(book.itemIds);

  const needLocation = (id: string, path: string): void => {
    if (!locations.has(id)) err(path, `A(z) „${id}" helyszín nem létezik.`);
  };
  const needObjectState = (object: string, state: string | undefined, path: string): void => {
    const o = objects.get(object);
    if (!o) {
      err(path, `A(z) „${object}" objektum nem létezik.`);
      return;
    }
    if (state !== undefined && !o.states.some((s) => s.id === state))
      err(path, `A(z) „${object}" objektumnak nincs „${state}" állapota.`);
  };
  const needItem = (id: string, path: string): void => {
    if (!items.has(id)) err(path, `A(z) „${id}" tárgy nem létezik.`);
  };
  const needClock = (what: string, path: string): void => {
    if (!book.hasClock)
      err(path, `A(z) ${what} óra modul (manifest clock) nélkül nem használható.`);
  };
  const needCharacter = (what: string, path: string) =>
    book.hasCharacter ||
    err(path, `A(z) ${what} karakter modul nélkül (characterMode: none) nem használható.`);

  const checkCondition = (c: ExploreCondition | undefined, path: string): void => {
    if (!c) return;
    switch (c.type) {
      case 'objectState':
        return needObjectState(c.object, c.state, path);
      case 'atLocation':
      case 'visitedLocation':
        return void needLocation(c.location, path);
      case 'puzzleSolved':
        return void (
          puzzles.has(c.puzzle) || err(path, `A(z) „${c.puzzle}" feladvány nem létezik.`)
        );
      case 'hasItem':
        return void needItem(c.itemId, path);
      case 'hero':
        return void needCharacter('hero feltétel', path);
      case 'statAtLeast':
        return void needCharacter('statAtLeast feltétel', path);
      case 'clockBefore':
        return needClock('clockBefore feltétel', path);
      case 'all':
      case 'any':
        return c.conditions.forEach((s, i) => checkCondition(s, `${path}.conditions[${i}]`));
      case 'not':
        return checkCondition(c.condition, `${path}.condition`);
    }
  };

  const moves: Array<[string, string]> = []; // statikus élek (effect moveTo)
  const checkEffects = (
    effects: readonly ExploreEffect[] | undefined,
    path: string,
    from?: readonly string[],
  ) => {
    effects?.forEach((e, i) => {
      const p = `${path}[${i}]`;
      switch (e.type) {
        case 'addItem':
        case 'removeItem':
          return needItem(e.itemId, p);
        case 'setObjectState':
          return needObjectState(e.object, e.state, p);
        case 'moveTo':
          for (const f of from ?? []) moves.push([f, e.location]);
          return void needLocation(e.location, p);
        case 'revealLocation':
          return void needLocation(e.location, p);
        case 'advanceClock':
          return needClock('advanceClock hatás', p);
        case 'changeStat':
          return needCharacter('changeStat hatás', p);
        case 'goToChapter':
          if (i !== effects.length - 1)
            err(p, 'A goToChapter hatás csak a lista utolsó eleme lehet.');
          if (book.chapterIds && !book.chapterIds.includes(e.chapterId))
            err(p, `A(z) „${e.chapterId}" fejezet nem létezik.`);
      }
    });
  };

  if (!locations.has(def.start)) err('start', `A kezdő helyszín („${def.start}") nem létezik.`);

  const edges = new Map<string, Set<string>>();
  const hotspotObjects = new Set<string>();
  for (const loc of def.locations) {
    const base = `locations[${loc.id}]`;
    edges.set(loc.id, new Set());
    uniq(
      [...loc.exits.map((e) => e.id), ...loc.hotspots.map((h) => h.id)],
      base,
      'kijárat/hotspot',
    );
    for (const v of loc.imageVariants ?? []) checkCondition(v.when, `${base}.imageVariants`);
    for (const exit of loc.exits) {
      const p = `${base}.exits[${exit.id}]`;
      const leaves = exit.effects?.some((e) => e.type === 'goToChapter');
      if (!leaves) {
        needLocation(exit.to, `${p}.to`);
        edges.get(loc.id)!.add(exit.to);
      }
      checkCondition(exit.visible, `${p}.visible`);
      checkCondition(exit.enabled, `${p}.enabled`);
      if (exit.cost) needClock('cost', `${p}.cost`);
      checkEffects(exit.effects, `${p}.effects`, [loc.id]);
    }
    for (const hs of loc.hotspots) {
      const p = `${base}.hotspots[${hs.id}]`;
      if (!objects.has(hs.object)) err(`${p}.object`, `A(z) „${hs.object}" objektum nem létezik.`);
      hotspotObjects.add(hs.object);
      checkCondition(hs.visible, `${p}.visible`);
      const obj = def.objects.find((o) => o.id === hs.object);
      for (const key of Object.keys(hs.sprites ?? {}))
        if (key !== 'default' && obj && !obj.states.some((st) => st.id === key))
          err(`${p}.sprites`, `A(z) „${key}" nem állapota a(z) „${hs.object}" objektumnak.`);
    }
    const all = [
      ...loc.exits.map((e) => ({ id: e.id, area: e.area })),
      ...loc.hotspots.map((h) => ({ id: h.id, area: h.area })),
    ];
    for (let a = 0; a < all.length; a++)
      for (let b = a + 1; b < all.length; b++)
        if (overlaps(all[a].area, all[b].area))
          warn(base, `A(z) „${all[a].id}" és „${all[b].id}" alakzata átfedi egymást.`);
  }

  const hotspotLocations = (objectId: string) =>
    def.locations.filter((l) => l.hotspots.some((h) => h.object === objectId)).map((l) => l.id);
  const boundPuzzles = new Set<string>();
  for (const obj of def.objects) {
    const base = `objects[${obj.id}]`;
    if (!hotspotObjects.has(obj.id) && !obj.hotspotless)
      err(
        base,
        `A(z) „${obj.id}" objektumra egyetlen hotspot sem mutat (hotspotless: true jelölhető).`,
      );
    uniq(
      obj.interactions.map((i) => i.id),
      base,
      'interakció',
    );
    obj.interactions.forEach((i, idx) => {
      const p = `${base}.interactions[${i.id}]`;
      for (const s of Array.isArray(i.state) ? i.state : i.state ? [i.state] : [])
        needObjectState(obj.id, s, `${p}.state`);
      if (i.item) needItem(i.item, `${p}.item`);
      if (i.puzzle) {
        boundPuzzles.add(i.puzzle);
        if (!puzzles.has(i.puzzle)) err(`${p}.puzzle`, `A(z) „${i.puzzle}" feladvány nem létezik.`);
      }
      checkCondition(i.when, `${p}.when`);
      if (i.cost) needClock('cost', `${p}.cost`);
      if (i.check) needCharacter('próba (check)', `${p}.check`);
      for (const out of i.check ? [i.success, i.failure] : [i]) {
        if (!out) continue;
        if (out.setState) needObjectState(obj.id, out.setState, `${p}.setState`);
        checkEffects(out.effects, `${p}.effects`, hotspotLocations(obj.id));
      }
      // árnyékolt interakció: egy korábbi, ugyanolyan (ige, tárgy, állapot) feltétel nélküli
      const earlier = obj.interactions
        .slice(0, idx)
        .find(
          (e) =>
            e.verb === i.verb &&
            e.item === i.item &&
            e.puzzle === i.puzzle &&
            !e.when &&
            !e.once &&
            JSON.stringify(e.state) === JSON.stringify(i.state),
        );
      if (earlier) warn(p, `Az interakciót a korábbi „${earlier.id}" árnyékolja, soha nem fut le.`);
    });
  }

  def.combinations.forEach((c) => {
    const p = `combinations[${c.id}]`;
    [c.a, c.b, ...(c.consume ?? []), ...c.gives].forEach((id) => needItem(id, p));
    for (const l of c.at ?? []) needLocation(l, `${p}.at`);
    checkCondition(c.when, `${p}.when`);
    checkEffects(c.effects, `${p}.effects`, [...locations]);
  });

  for (const pz of def.puzzles) {
    const p = `puzzles[${pz.id}]`;
    if (!boundPuzzles.has(pz.id))
      err(p, `A(z) „${pz.id}" feladványra egyetlen input interakció sem mutat.`);
    if (pz.hintCost) needClock('hintCost', p);
    for (const out of [pz.onSolve, pz.onFail])
      checkEffects(out?.effects, `${p}.effects`, [...locations]);
  }

  // Elérhetőség a kezdőhelyről (a feltételeket figyelmen kívül hagyva).
  for (const [from, to] of moves) edges.get(from)?.add(to);
  const seen = new Set<string>();
  const queue = locations.has(def.start) ? [def.start] : [];
  while (queue.length) {
    const cur = queue.shift()!;
    if (seen.has(cur)) continue;
    seen.add(cur);
    for (const n of edges.get(cur) ?? []) queue.push(n);
  }
  for (const loc of def.locations)
    if (!seen.has(loc.id))
      err(`locations[${loc.id}]`, `A(z) „${loc.id}" helyszín nem érhető el a kezdőhelyről.`);

  return { errors, warnings };
}
