import { useState } from 'react';
import { checkTarget, type CheckResult } from '../../engine/core/checks';
import { coreToLegacy } from '../../engine/core/legacyBridge';
import { canUseCardOnChoice, getLockedChoices } from '../../engine/story/engine';
import { Language } from '../../platform/language';
import { describeCondition } from '../lockedChoices';
import { CharacterSheet } from '../components/CharacterSheet';
import { GameHud } from '../components/GameHud';
import { InventoryPanel } from '../components/InventoryPanel';
import { SceneView } from '../components/SceneView';
import type { DeductionState } from '../../engine/deduction/engine';
import type { DeductionDef } from '../../engine/deduction/schema';
import { explorationView, type ExplorationState } from '../../engine/explore/engine';
import { DeductionNotebook } from '../deduction/DeductionNotebook';
import { townView, type TownState } from '../../engine/town/engine';
import type { TownDef } from '../../engine/town/schema';
import { TownPanels } from '../town/TownPanels';
import type { ExplorationDef, Localized, Shape, Verb } from '../../engine/explore/schema';
import {
  dispatchHostAction,
  hostActions,
  rerollWithCard,
  type Book,
  type HostState,
} from '../../engine/host/host';
import type { EngineEvent } from '../../engine/host/types';
import type { Story } from '../../engine/schema';
import './explore.css';

type Locale = 'hu' | 'en';

export interface ExplorationPlayerProps {
  book: Book;
  host: HostState;
  onHost: (next: HostState) => void;
  locale?: Locale;
  /** Képútvonal → URL. Hiányában a képhelyőrző (szürke háttér) látszik. */
  resolveImage?: (path: string) => string | undefined;
  /** Story-jelenet illusztrációja a csomópont azonosítója alapján. */
  resolveIllustration?: (
    nodeId: string,
  ) => { url: string; alt: string; focus?: string } | undefined;
  statLabels?: Record<string, string>;
  showLockedChoices?: boolean;
  /** Fejlesztői hotspot-fedvény: a területek körvonala és neve mindig látszik. */
  overlay?: boolean;
}

const VERB_LABEL: Record<Verb, Record<Locale, string>> = {
  examine: { hu: 'Megvizsgál', en: 'Examine' },
  take: { hu: 'Felvesz', en: 'Take' },
  open: { hu: 'Kinyit', en: 'Open' },
  use: { hu: 'Használ', en: 'Use' },
  input: { hu: 'Kód megadása', en: 'Enter code' },
  push: { hu: 'Megmozdít', en: 'Push' },
};

const T = {
  list: { hu: 'Mit látok itt?', en: 'What do I see here?' },
  exits: { hu: 'Kijáratok', en: 'Exits' },
  inventory: { hu: 'Tárgyaim', en: 'Items' },
  empty: { hu: 'Nincs nálad semmi.', en: 'You carry nothing.' },
  combine: { hu: 'Összekapcsol', en: 'Combine' },
  hint: { hu: 'Súgó', en: 'Hint' },
  submit: { hu: 'Megad', en: 'Submit' },
  undo: { hu: 'Töröl', en: 'Undo' },
  reset: { hu: 'Újra', en: 'Reset' },
  chosen: { hu: 'Kiválasztott sorrend', en: 'Chosen order' },
  close: { hu: 'Bezár', en: 'Close' },
  log: { hu: 'Napló', en: 'Log' },
  ended: { hu: 'A történet véget ért.', en: 'The story has ended.' },
  checkOk: { hu: 'A próba sikerült.', en: 'The check succeeded.' },
  checkFail: { hu: 'A próba nem sikerült.', en: 'The check failed.' },
  deadline: { hu: 'Lejárt egy határidő.', en: 'A deadline has passed.' },
  map: { hu: 'Térkép', en: 'Map' },
  clock: { hu: 'Idő', en: 'Time' },
};

const pick = (t: Localized, locale: Locale) => (locale === 'en' && t.en ? t.en : t.hu);

function boxOf(area: Shape): {
  left: number;
  top: number;
  width: number;
  height: number;
  clip?: string;
} {
  if (area.type === 'rect') return { left: area.x, top: area.y, width: area.w, height: area.h };
  const xs = area.points.map((p) => p[0]);
  const ys = area.points.map((p) => p[1]);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) - left || 1;
  const height = Math.max(...ys) - top || 1;
  const clip = `polygon(${area.points
    .map(([x, y]) => `${((x - left) / width) * 100}% ${((y - top) / height) * 100}%`)
    .join(',')})`;
  return { left, top, width, height, clip };
}

function formatClock(minutes: number, display: 'hhmm' | 'minutes' | 'turns'): string {
  if (display !== 'hhmm') return String(minutes);
  const m = minutes % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function ExplorationPlayer({
  book,
  host,
  onHost,
  locale = 'hu',
  resolveImage,
  resolveIllustration,
  statLabels,
  showLockedChoices,
  overlay,
}: ExplorationPlayerProps) {
  const { game } = host;
  const chapterId = game.book.chapterId;
  const chapter = book.chapters[chapterId];
  const [selected, setSelected] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [sequence, setSequence] = useState<string[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [lastCheck, setLastCheck] = useState<CheckResult | null>(null);
  const itemName = (id: string) => book.view.items.find((i) => i.id === id)?.name ?? id;

  const say = (events: EngineEvent[]) => {
    const lines: string[] = [];
    const checks = events.flatMap((e) => (e.type === 'check' ? [e.result] : []));
    setLastCheck(checks.length ? checks[checks.length - 1] : null);
    for (const e of events) {
      if (e.type === 'message') lines.push(pick(e.text, locale));
      else if (e.type === 'check')
        lines.push(pick(e.result.success ? T.checkOk : T.checkFail, locale));
      else if (e.type === 'itemGained') lines.push(`+ ${itemName(e.itemId)}`);
      else if (e.type === 'itemLost') lines.push(`− ${itemName(e.itemId)}`);
      else if (e.type === 'deadline') {
        if (!events.some((x) => x.type === 'message')) lines.push(pick(T.deadline, locale));
      } else if (e.type === 'loopReset')
        lines.push(
          locale === 'en'
            ? `It is morning again. The day starts over (loop ${e.count + 1}).`
            : `Újra reggel van. A nap elölről kezdődik (${e.count + 1}. hurok).`,
        );
    }
    if (lines.length) setLog((old) => [...lines, ...old].slice(0, 20));
  };

  const act = (action: Record<string, unknown>) => {
    try {
      const r = dispatchHostAction(book, host, { chapterId, action: action as { type: string } });
      say(r.events);
      onHost(r.host);
    } catch (error) {
      setLog((old) => [error instanceof Error ? error.message : String(error), ...old]);
    }
  };

  const clock = game.core.clock;
  const clockText =
    clock !== undefined && book.clock ? formatClock(clock, book.clock.display) : undefined;
  const logView = log.length > 0 && (
    <section aria-label={pick(T.log, locale)} className="explore-log" aria-live="polite">
      {log.slice(0, 4).map((line, i) => (
        <p key={`${i}-${line}`}>{line}</p>
      ))}
    </section>
  );

  const inventory = (
    <section aria-label={pick(T.inventory, locale)} className="explore-inventory">
      <h3>{pick(T.inventory, locale)}</h3>
      {game.core.items.length === 0 ? (
        <p>{pick(T.empty, locale)}</p>
      ) : (
        <ul>
          {game.core.items.map((id) => (
            <li key={id}>
              <button
                type="button"
                aria-pressed={picked === id}
                onClick={() => {
                  if (picked && picked !== id) {
                    act({ type: 'combine', a: picked, b: id });
                    setPicked(null);
                  } else setPicked(picked === id ? null : id);
                }}
              >
                {itemName(id)}
              </button>
            </li>
          ))}
        </ul>
      )}
      {picked && (
        <p className="explore-hint">
          {pick(T.combine, locale)}: {itemName(picked)} + …
        </p>
      )}
    </section>
  );

  if (game.book.endingId !== null) {
    const endingNode = Object.values(book.chapters)
      .filter((c) => c.engine === 'story')
      .flatMap((c) => (c.def as Story).nodes)
      .find((n) => n.id === game.book.endingId && n.kind === 'ending');
    return (
      <div className="explore-player" data-ending={game.book.endingId}>
        {endingNode && <h2>{endingNode.title}</h2>}
        {endingNode && <p>{endingNode.text}</p>}
        <p role="status">{pick(T.ended, locale)}</p>
        <p data-testid="ending-id">{game.book.endingId}</p>
      </div>
    );
  }

  if (chapter.engine === 'story') {
    const story = chapter.def as Story;
    const state = game.book.chapters[chapterId].state as { nodeId: string };
    const node = story.nodes.find((n) => n.id === state.nodeId);
    const content = { heroes: [...book.view.heroes], items: [...book.view.items], story };
    const legacy = game.core.heroId !== undefined ? coreToLegacy(game.core, state.nodeId) : null;
    const hero = legacy
      ? (legacy.customHero ?? book.view.heroes.find((h) => h.id === legacy.heroId))
      : undefined;
    const choices = hostActions(book, host).flatMap(({ action }) =>
      node?.kind === 'scene' ? node.choices.filter((c) => c.id === action.choiceId) : [],
    );
    const timeline = game.timeline ?? [];
    const step = timeline[timeline.length - 1];
    let rerollIndex: number | undefined;
    if (legacy && lastCheck?.success === false && step?.outcome === 'failure') {
      const before = step.before.chapters[step.before.chapterId]?.state as
        { nodeId?: string } | undefined;
      if (before?.nodeId) {
        const base = coreToLegacy(
          {
            ...step.before.core,
            ...(game.core.customHero ? { customHero: game.core.customHero } : {}),
          },
          before.nodeId,
        );
        if (canUseCardOnChoice(content, base, step.choiceId)) rerollIndex = timeline.length - 1;
      }
    }
    const image = node ? resolveIllustration?.(node.id) : undefined;
    const choose = (choiceId: string, useCard: boolean) =>
      act({ type: 'choose', choiceId, ...(useCard ? { useCard: true } : {}) });

    return (
      <Language.Provider value={locale}>
        <div className="explore-player">
          {node?.kind === 'scene' && legacy && hero ? (
            <SceneView
              node={node}
              choices={choices}
              lockedChoices={
                showLockedChoices
                  ? getLockedChoices(content, legacy).flatMap((choice) =>
                      choice.condition
                        ? [
                            {
                              id: choice.id,
                              text: choice.text,
                              reason: describeCondition(choice.condition, {
                                heroes: content.heroes,
                                items: content.items,
                                statLabels,
                                locale,
                              }),
                            },
                          ]
                        : [],
                    )
                  : undefined
              }
              onReroll={
                rerollIndex === undefined
                  ? undefined
                  : () => {
                      const r = rerollWithCard(book, host, rerollIndex);
                      if (r) {
                        say(r.events);
                        onHost(r.host);
                      }
                    }
              }
              canUseCard={(choiceId) => canUseCardOnChoice(content, legacy, choiceId)}
              cardName={hero.card.name}
              checkTarget={(stat) => checkTarget(legacy, content.items, stat)}
              statLabels={statLabels}
              lastCheck={lastCheck}
              imageUrl={image?.url}
              imageAlt={image?.alt}
              imageFocus={image?.focus}
              hud={<GameHud hero={hero} state={legacy} statLabels={statLabels} onOpen={() => {}} />}
              onChoose={choose}
            />
          ) : (
            <>
              <h2>{node?.title}</h2>
              <p>{node?.kind === 'scene' || node?.kind === 'ending' ? node.text : ''}</p>
              <ul>
                {choices.map((choice) => (
                  <li key={choice.id}>
                    <button type="button" onClick={() => choose(choice.id, false)}>
                      {choice.text}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {legacy && hero?.card.options.some((o) => o.type === 'heal') && !legacy.cardUsed && (
            <button type="button" onClick={() => act({ type: 'useHealCard' })}>
              {hero.card.name}
            </button>
          )}
          {legacy && hero && (
            <details className="explore-sheet">
              <summary>
                {locale === 'en' ? 'Character and gear' : 'Karakter és felszerelés'}
              </summary>
              <CharacterSheet
                hero={hero}
                statLabels={statLabels}
                state={legacy}
                onUseHealCard={() => act({ type: 'useHealCard' })}
              />
              <InventoryPanel itemIds={legacy.items} allItems={[...book.view.items]} />
            </details>
          )}
          {logView}
        </div>
      </Language.Provider>
    );
  }

  if (chapter.engine === 'deduction') {
    return (
      <Language.Provider value={locale}>
        <DeductionNotebook
          def={chapter.def as DeductionDef}
          core={game.core}
          state={game.book.chapters[chapterId].state as DeductionState}
          locale={locale}
          clockText={clockText}
          act={act}
          resolveImage={resolveImage}
          log={logView}
        />
      </Language.Provider>
    );
  }

  const isTown = chapter.engine === 'town';
  const townState = isTown ? (game.book.chapters[chapterId].state as TownState) : undefined;
  const town = townState
    ? townView(chapter.def as TownDef, game.core, townState, book.view)
    : undefined;
  const def = chapter.def as ExplorationDef;
  const state = townState?.explore ?? (game.book.chapters[chapterId].state as ExplorationState);
  const view = town ? town.explore : explorationView(def, game.core, state, book.view);
  const mapNodes = town
    ? town.places.map((p) => ({ ...p, status: p.current ? 'current' : 'known' }))
    : view.map;
  const loopCount = book.loop ? (game.core.counters[book.loop.counter] ?? 0) + 1 : undefined;
  const object = view.objects.find((o) => o.id === selected);
  const puzzle = object?.puzzleId ? def.puzzles.find((p) => p.id === object.puzzleId) : undefined;
  const image = resolveImage?.(view.location.image);

  return (
    <div className="explore-player">
      <header className="explore-header">
        <h2>{pick(view.location.title, locale)}</h2>
        {clockText && (
          <span aria-label={pick(T.clock, locale)} data-testid="clock">
            {clockText}
          </span>
        )}
        {loopCount !== undefined && (
          <span data-testid="loop" className="explore-loop">
            {locale === 'en' ? `Loop ${loopCount}` : `${loopCount}. hurok`}
          </span>
        )}
      </header>

      <div
        className="explore-stage"
        style={image ? { backgroundImage: `url(${image})` } : undefined}
        data-overlay={overlay ? 'on' : 'off'}
      >
        {view.hotspots.map((h) => {
          const b = boxOf(h.area);
          return (
            <button
              key={h.id}
              type="button"
              className="explore-hotspot"
              aria-label={pick(h.name, locale)}
              style={{
                left: `${b.left}%`,
                top: `${b.top}%`,
                width: `${b.width}%`,
                height: `${b.height}%`,
                clipPath: b.clip,
              }}
              onClick={() => setSelected(h.objectId)}
            >
              {overlay && <span>{pick(h.name, locale)}</span>}
            </button>
          );
        })}
      </div>

      <section aria-label={pick(T.list, locale)} className="explore-list">
        <h3>{pick(T.list, locale)}</h3>
        <ul>
          {view.objects.map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => setSelected(o.id)}>
                {pick(o.name, locale)}
              </button>
            </li>
          ))}
        </ul>
        <h3>{pick(T.exits, locale)}</h3>
        <ul>
          {view.exits.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                aria-disabled={e.locked}
                data-locked={e.locked}
                onClick={() => act({ type: 'move', exitId: e.id })}
              >
                {pick(e.label, locale)}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {object && (
        <section aria-label={pick(object.name, locale)} className="explore-panel">
          <h3>{pick(object.name, locale)}</h3>
          <p>{pick(object.text, locale)}</p>
          <ul>
            {object.verbs.map((verb) => (
              <li key={verb}>
                <button
                  type="button"
                  onClick={() => act({ type: 'interact', objectId: object.id, verb })}
                >
                  {VERB_LABEL[verb][locale]}
                </button>
              </li>
            ))}
            {object.useItems.map((itemId) => (
              <li key={itemId}>
                <button
                  type="button"
                  onClick={() =>
                    act({ type: 'interact', objectId: object.id, verb: 'use', itemId })
                  }
                >
                  {VERB_LABEL.use[locale]}: {itemName(itemId)}
                </button>
              </li>
            ))}
          </ul>
          {puzzle && puzzle.kind === 'sequence' && (
            <div className="explore-sequence" role="group" aria-label={pick(puzzle.prompt, locale)}>
              <p>{pick(puzzle.prompt, locale)}</p>
              <ul className="explore-sequence__symbols">
                {(puzzle.symbols ?? []).map((symbol) => (
                  <li key={symbol.id}>
                    <button
                      type="button"
                      disabled={sequence.length >= (puzzle.length ?? 0)}
                      onClick={() => setSequence((old) => [...old, symbol.id])}
                    >
                      {pick(symbol.label, locale)}
                    </button>
                  </li>
                ))}
              </ul>
              <p
                aria-label={pick(T.chosen, locale)}
                aria-live="polite"
                data-testid="sequence-chosen"
              >
                {sequence
                  .map((id) =>
                    pick(puzzle.symbols?.find((x) => x.id === id)?.label ?? { hu: id }, locale),
                  )
                  .join(' → ') || '…'}
              </p>
              <button
                type="button"
                disabled={sequence.length === 0}
                onClick={() => setSequence((old) => old.slice(0, -1))}
              >
                {pick(T.undo, locale)}
              </button>
              <button
                type="button"
                disabled={sequence.length === 0}
                onClick={() => setSequence([])}
              >
                {pick(T.reset, locale)}
              </button>
              <button
                type="button"
                disabled={sequence.length !== puzzle.length}
                onClick={() => {
                  act({ type: 'input', objectId: object.id, puzzleId: puzzle.id, value: sequence });
                  setSequence([]);
                }}
              >
                {pick(T.submit, locale)}
              </button>
              <button type="button" onClick={() => act({ type: 'hint', puzzleId: puzzle.id })}>
                {pick(T.hint, locale)}
              </button>
            </div>
          )}
          {puzzle && puzzle.kind !== 'sequence' && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                act({ type: 'input', objectId: object.id, puzzleId: puzzle.id, value: answer });
                setAnswer('');
              }}
            >
              <label>
                {pick(puzzle.prompt, locale)}
                <input
                  value={answer}
                  inputMode={puzzle.kind === 'digits' ? 'numeric' : 'text'}
                  maxLength={puzzle.kind === 'digits' ? puzzle.length : undefined}
                  onChange={(event) => setAnswer(event.target.value)}
                />
              </label>
              <button type="submit">{pick(T.submit, locale)}</button>
              <button type="button" onClick={() => act({ type: 'hint', puzzleId: puzzle.id })}>
                {pick(T.hint, locale)}
              </button>
            </form>
          )}
          <button
            type="button"
            data-android-back
            onClick={() => {
              setSelected(null);
              setSequence([]);
            }}
          >
            {pick(T.close, locale)}
          </button>
        </section>
      )}

      {town && <TownPanels view={town} locale={locale} act={act} />}
      {inventory}
      {mapNodes.length > 1 && (
        <section aria-label={pick(T.map, locale)} className="explore-map">
          <h3>{pick(T.map, locale)}</h3>
          <div className="explore-minimap" aria-hidden="true" data-testid="minimap">
            {mapNodes.map((m) => (
              <span
                key={m.id}
                className="explore-minimap__node"
                data-status={m.status}
                style={{ left: `${m.x}%`, top: `${m.y}%` }}
              >
                <span className="explore-minimap__dot" />
                <span className="explore-minimap__label">{pick(m.title, locale)}</span>
              </span>
            ))}
          </div>
          <ul>
            {mapNodes.map((m) => (
              <li key={m.id} data-status={m.status}>
                {pick(m.title, locale)}
              </li>
            ))}
          </ul>
        </section>
      )}
      {logView}
    </div>
  );
}
