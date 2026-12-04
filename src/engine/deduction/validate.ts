import { dialogueIdIssues, findStatement } from '../core/dialogue';
import type { ContentError } from '../story/validate';
import type { DeductionCondition, DeductionDef, DeductionEffect } from './schema';

/** Hivatkozás- és igazságosság-validátor a nyomozás fejezetekhez (docs/deduction-spec.md 6). */

export interface DeductionBookInfo {
  itemIds: readonly string[];
  chapterIds?: readonly string[];
  hasClock: boolean;
}

export interface DeductionValidation {
  errors: ContentError[];
  warnings: ContentError[];
}

export function validateDeduction(def: DeductionDef, book: DeductionBookInfo): DeductionValidation {
  const errors: ContentError[] = [];
  const warnings: ContentError[] = [];
  const err = (path: string, message: string) => errors.push({ path, message });
  const warn = (path: string, message: string) => warnings.push({ path, message });

  for (const issue of dialogueIdIssues(def.persons)) err('persons', issue);
  const uniq = (ids: string[], path: string, label: string) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) err(path, `A(z) „${id}" ${label} azonosító többször szerepel.`);
      seen.add(id);
    }
  };
  uniq(
    def.evidence.map((e) => e.id),
    'evidence',
    'bizonyíték',
  );
  uniq(
    def.syntheses.map((s) => s.id),
    'syntheses',
    'összevetés',
  );
  uniq(
    def.contradictions.map((c) => c.id),
    'contradictions',
    'ellentmondás',
  );
  uniq(
    def.board.questions.map((q) => q.id),
    'board.questions',
    'kérdés',
  );
  uniq(
    def.verdicts.map((v) => v.id),
    'verdicts',
    'verdikt',
  );
  uniq(
    (def.hints ?? []).map((h) => h.id),
    'hints',
    'súgó',
  );
  uniq(
    (def.days ?? []).map((d) => d.id),
    'days',
    'nap',
  );

  const evidenceIds = new Set(def.evidence.map((e) => e.id));
  const statementIds = new Set(
    def.persons.flatMap((p) => p.topics.flatMap((t) => t.statements.map((s) => s.id))),
  );
  const contradictionIds = new Set(def.contradictions.map((c) => c.id));
  const synthesisIds = new Set(def.syntheses.map((s) => s.id));
  const questions = new Map(def.board.questions.map((q) => [q.id, q]));
  const items = new Set(book.itemIds);

  const checkCondition = (c: DeductionCondition | undefined, path: string): void => {
    if (!c) return;
    switch (c.type) {
      case 'heard':
        if (!statementIds.has(c.statement)) err(path, `Ismeretlen állítás: „${c.statement}".`);
        break;
      case 'asked': {
        const p = def.persons.find((x) => x.id === c.person);
        if (!p) err(path, `Ismeretlen személy: „${c.person}".`);
        else if (!p.topics.some((t) => t.id === c.topic))
          err(path, `Ismeretlen téma: „${c.person}.${c.topic}".`);
        break;
      }
      case 'contradictionFound':
        if (!contradictionIds.has(c.contradiction))
          err(path, `Ismeretlen ellentmondás: „${c.contradiction}".`);
        break;
      case 'synthesized':
        if (!synthesisIds.has(c.synthesis)) err(path, `Ismeretlen összevetés: „${c.synthesis}".`);
        break;
      case 'hasItem':
        if (!items.has(c.itemId)) err(path, `Ismeretlen tárgy: „${c.itemId}".`);
        break;
      case 'clockBefore':
        if (!book.hasClock) err(path, 'Óra modul nélkül nincs clockBefore.');
        break;
      case 'all':
      case 'any':
        c.conditions.forEach((x, i) => checkCondition(x, `${path}.conditions[${i}]`));
        break;
      case 'not':
        checkCondition(c.condition, `${path}.condition`);
        break;
      default:
        break;
    }
  };
  const checkEffects = (effects: readonly DeductionEffect[] | undefined, path: string) => {
    (effects ?? []).forEach((e, i) => {
      if ((e.type === 'addItem' || e.type === 'removeItem') && !items.has(e.itemId))
        err(`${path}[${i}]`, `Ismeretlen tárgy: „${e.itemId}".`);
      if (e.type === 'advanceClock' && !book.hasClock)
        err(`${path}[${i}]`, 'Óra modul nélkül nincs advanceClock.');
    });
  };

  def.persons.forEach((p, pi) => {
    checkCondition(p.present, `persons[${pi}].present`);
    p.topics.forEach((t, ti) => {
      checkCondition(t.visible, `persons[${pi}].topics[${ti}].visible`);
      t.statements.forEach((s, si) => {
        const path = `persons[${pi}].topics[${ti}].statements[${si}]`;
        checkCondition(s.visible, `${path}.visible`);
        checkEffects(s.effects, `${path}.effects`);
      });
    });
  });

  def.syntheses.forEach((s, i) => {
    for (const id of [s.a, s.b])
      if (!evidenceIds.has(id)) err(`syntheses[${i}]`, `Ismeretlen bizonyíték: „${id}".`);
    if (s.gives && !evidenceIds.has(s.gives))
      err(`syntheses[${i}].gives`, `Ismeretlen bizonyíték: „${s.gives}".`);
    checkEffects(s.effects, `syntheses[${i}].effects`);
  });
  const pairs = new Set<string>();
  def.syntheses.forEach((s, i) => {
    const key = [s.a, s.b].sort().join('+');
    if (pairs.has(key)) err(`syntheses[${i}]`, `Ugyanaz a bizonyítékpár kétszer: „${key}".`);
    pairs.add(key);
  });

  def.contradictions.forEach((c, i) => {
    const path = `contradictions[${i}]`;
    if (!statementIds.has(c.statement)) err(path, `Ismeretlen állítás: „${c.statement}".`);
    if (!evidenceIds.has(c.evidence)) err(path, `Ismeretlen bizonyíték: „${c.evidence}".`);
    for (const id of c.reveals ?? []) {
      if (!statementIds.has(id)) err(`${path}.reveals`, `Ismeretlen állítás: „${id}".`);
      else if (
        c.statement &&
        findStatement(def.persons, id)?.person.id !==
          findStatement(def.persons, c.statement)?.person.id
      )
        warn(
          `${path}.reveals`,
          `A(z) „${id}" állítást más személy mondja, mint akit szembesítesz.`,
        );
    }
    checkEffects(c.effects, `${path}.effects`);
  });
  // Egy állítás + bizonyíték pár csak egyszer.
  const cpairs = new Set<string>();
  def.contradictions.forEach((c, i) => {
    const key = `${c.statement}+${c.evidence}`;
    if (cpairs.has(key)) err(`contradictions[${i}]`, `Ugyanaz a szembesítés kétszer: „${key}".`);
    cpairs.add(key);
  });

  (def.locations ?? []).forEach((l, i) => {
    if (book.chapterIds && !book.chapterIds.includes(l.chapter))
      err(`locations[${i}].chapter`, `Ismeretlen fejezet: „${l.chapter}".`);
    checkCondition(l.visible, `locations[${i}].visible`);
  });

  if (def.days?.length && !book.hasClock) err('days', 'A napokhoz óra modul kell.');

  def.verdicts.forEach((v, i) => {
    const path = `verdicts[${i}]`;
    for (const a of v.answers ?? []) {
      const q = questions.get(a.question);
      if (!q) err(path, `Ismeretlen kérdés: „${a.question}".`);
      else if (!q.options.some((o) => o.id === a.option))
        err(path, `Ismeretlen válasz: „${a.question}.${a.option}".`);
    }
    for (const id of v.correct ?? [])
      if (!questions.has(id)) err(path, `Ismeretlen kérdés: „${id}".`);
    if (
      v.exit.type === 'goToChapter' &&
      book.chapterIds &&
      !book.chapterIds.includes(v.exit.chapterId)
    )
      err(`${path}.exit`, `Ismeretlen fejezet: „${v.exit.chapterId}".`);
    checkEffects(v.effects, `${path}.effects`);
  });

  (def.hints ?? []).forEach((h, i) => checkCondition(h.when, `hints[${i}].when`));

  // Igazságosság: a támogató utak létező elemekre hivatkoznak; szigorú módban ≥ 2 diszjunkt út kérdésenként.
  const supportable = (id: string) =>
    evidenceIds.has(id) || contradictionIds.has(id) || synthesisIds.has(id) || statementIds.has(id);
  def.board.questions.forEach((q, i) => {
    const path = `board.questions[${i}].support`;
    for (const route of q.support ?? [])
      for (const id of route) if (!supportable(id)) err(path, `Ismeretlen támogató elem: „${id}".`);
    if (def.fairness === 'strict') {
      const routes = q.support ?? [];
      if (routes.length < 2) err(path, `A(z) „${q.id}" kérdéshez legalább két bizonyítékút kell.`);
      for (let a = 0; a < routes.length; a++)
        for (let b = a + 1; b < routes.length; b++)
          if (routes[a].some((id) => routes[b].includes(id)))
            err(path, `A(z) „${q.id}" kérdés ${a + 1}. és ${b + 1}. útja nem diszjunkt.`);
    }
  });

  return { errors, warnings };
}
