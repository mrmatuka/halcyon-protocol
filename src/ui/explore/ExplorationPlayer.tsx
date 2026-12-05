import { useLayoutEffect, useRef, useState } from 'react';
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
import { placeFigures } from './placeFigures';
import { SceneMap } from './SceneMap';
import { ToolButton } from './SceneTools';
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
  empty: { hu: 'Üres. Amit felveszel, ide kerül.', en: 'Empty. Whatever you pick up goes here.' },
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
  listSummary: { hu: 'Mit látok itt? (lista nézet)', en: 'What do I see here? (list view)' },
  flash: { hu: 'Mi kattintható?', en: 'What can I tap?' },
  holding: { hu: 'A kezedben', en: 'In your hand' },
  holdingHint: {
    hu: 'koppints a képen arra, amin használnád, vagy egy másik tárgyra, hogy összekapcsold.',
    en: 'tap what you want to use it on in the picture, or another item to combine them.',
  },
  noUse: { hu: 'Ez itt nem használható.', en: 'That does not work here.' },
  digit: { hu: 'számjegy', en: 'digit' },
  digitUp: { hu: 'számjegy fel', en: 'digit up' },
  digitDown: { hu: 'számjegy le', en: 'digit down' },
  tryCode: { hu: 'Kipróbálom', en: 'Try it' },
  talkTo: { hu: 'beszélj vele', en: 'talk to them' },
  tools: { hu: 'Eszközök', en: 'Tools' },
  here: { hu: 'Itt van', en: 'Here' },
  wait: { hu: 'Várakozás', en: 'Wait' },
  journal: { hu: 'Napló', en: 'Journal' },
  listShort: { hu: 'Lista', en: 'List' },
  noLog: { hu: 'Még nem történt semmi.', en: 'Nothing has happened yet.' },
};

const pick = (t: Localized, locale: Locale) => (locale === 'en' && t.en ? t.en : t.hu);

type Sheet = 'map' | 'people' | 'wait' | 'journal' | 'list';
const SHEET_TITLE: Record<Sheet, Localized> = {
  map: { hu: 'Térkép', en: 'Map' },
  people: { hu: 'Itt van', en: 'Here' },
  wait: { hu: 'Várakozás', en: 'Wait' },
  journal: { hu: 'Napló', en: 'Journal' },
  list: { hu: 'Mit látok itt?', en: 'What do I see here?' },
};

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
  const [digits, setDigits] = useState<number[]>([]);
  const [flash, setFlash] = useState(false);
  const [talkTo, setTalkTo] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState<number | null>(null);
  const [pan, setPan] = useState<'none' | 'left' | 'right' | 'both'>('none');
  /** Jelzi, merre lehet még húzni a képet (a széleken halvány nyíl). */
  const updatePan = () => {
    const vp = viewportRef.current;
    if (!vp) return;
    const max = vp.scrollWidth - vp.clientWidth;
    const left = vp.scrollLeft > 4;
    const right = vp.scrollLeft < max - 4;
    setPan(max <= 4 ? 'none' : left && right ? 'both' : left ? 'left' : 'right');
  };
  // Telefonon a játékterület pontosan kitölti a képernyőt (fent a jelenet tetejétől az alsó navigációig).
  useLayoutEffect(() => {
    const measure = () => {
      const root = rootRef.current;
      if (!root) return;
      const nav = document.querySelector('.platform-nav');
      // Játékmódban a navigáció lecsúszik: nem foglal helyet.
      const navH =
        nav && !nav.closest('[data-immersive]') && getComputedStyle(nav).position === 'fixed'
          ? nav.getBoundingClientRect().height
          : 0;
      // Telefonon a játék sávja (vissza, cím, Menü) alul, a hüvelykujj alatt van: azt is kihagyjuk.
      const bar = root.closest('.game-skin')?.querySelector('.game-toolbar');
      const barH =
        bar && getComputedStyle(bar).position === 'fixed' ? bar.getBoundingClientRect().height : 0;
      const top = root.getBoundingClientRect().top + window.scrollY;
      setAvail(Math.max(320, Math.floor(window.innerHeight - top - navH - barH)));
    };
    if (window.matchMedia?.('(max-width: 839px) and (orientation: portrait)').matches)
      window.scrollTo(0, 0);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
    // A jelenet csak felfedezős fejezetben van a lapon: fejezetváltáskor újramérünk.
  }, [chapterId, chapter.engine]);
  const [ratio, setRatio] = useState('16 / 9');
  const [log, setLog] = useState<string[]>([]);
  /** Az utolsó művelet hány sort hozott: ezek látszanak a kép alatti feliratban. */
  const [batch, setBatch] = useState(1);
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
    if (lines.length) {
      setLog((old) => [...lines, ...old].slice(0, 20));
      setBatch(lines.length);
    }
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
  const heldName = picked ? itemName(picked) : undefined;
  const lastLine = log[0];
  const figures = town
    ? placeFigures(
        town.people.filter((x) => x.portrait && resolveImage?.(x.portrait)).map((x) => x.id),
        [
          ...view.hotspots.map((h) => boxOf(h.area)),
          ...view.exits.flatMap((e) => {
            const b = boxOf(e.area);
            // A kijárat-címke helye (a terület közepén, kb. 30% × 12%).
            return [
              b,
              {
                left: b.left + b.width / 2 - 15,
                top: b.top + b.height / 2 - 6,
                width: 30,
                height: 12,
              },
            ];
          }),
        ],
      )
    : [];

  const tapObject = (objectId: string) => {
    const target = view.objects.find((o) => o.id === objectId);
    if (picked && target) {
      if (target.useItems.includes(picked)) {
        act({ type: 'interact', objectId, verb: 'use', itemId: picked });
        setPicked(null);
        setSelected(null);
      } else {
        setLog((old) => [
          `${pick(T.noUse, locale)} (${itemName(picked)} → ${pick(target.name, locale)})`,
          ...old,
        ]);
        setBatch(1);
      }
      return;
    }
    setSequence([]);
    setDigits([]);
    setSheet(null);
    setTalkTo(null);
    setSelected(selected === objectId ? null : objectId);
  };

  const closeSheets = () => {
    setSelected(null);
    setTalkTo(null);
    setSheet(null);
    setSequence([]);
    setDigits([]);
  };
  const toggle = (next: Sheet) => {
    const open = sheet === next && !selected && !talkTo;
    closeSheets();
    if (!open) setSheet(next);
  };
  const closeButton = (
    <button
      type="button"
      className="scene-sheet__close"
      aria-label={pick(T.close, locale)}
      title={pick(T.close, locale)}
      data-android-back
      onClick={closeSheets}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" />
      </svg>
    </button>
  );

  /** Utazás a térképről: a kijárat-lánc lépésenként; ha egy lépés nem visz tovább, megáll. */
  const travel = (exits: string[]) => {
    const where = (h: HostState) => {
      const st = h.game.book.chapters[chapterId]?.state as
        (ExplorationState & { explore?: ExplorationState }) | undefined;
      return st?.explore?.locationId ?? st?.locationId;
    };
    let h = host;
    const events: Parameters<typeof say>[0] = [];
    for (const exitId of exits) {
      const before = where(h);
      try {
        const r = dispatchHostAction(book, h, { chapterId, action: { type: 'move', exitId } });
        events.push(...r.events);
        h = r.host;
      } catch {
        break;
      }
      if (h.game.book.chapterId !== chapterId || h.game.book.endingId !== null) break;
      if (where(h) === before) break;
    }
    say(events);
    onHost(h);
  };

  const sceneInventory = (
    <section aria-label={pick(T.inventory, locale)} className="explore-inventory scene-inventory">
      <h3>{pick(T.inventory, locale)}</h3>
      {game.core.items.length === 0 ? (
        <p className="scene-inventory__empty">{pick(T.empty, locale)}</p>
      ) : (
        <ul>
          {game.core.items.map((id) => (
            <li key={id}>
              <button
                type="button"
                className="scene-item"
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
      {heldName && (
        <p className="explore-hint" role="status">
          {pick(T.holding, locale)}: <strong>{heldName}</strong> – {pick(T.holdingHint, locale)}
        </p>
      )}
    </section>
  );

  const digitCount = puzzle?.kind === 'digits' ? (puzzle.length ?? 4) : 0;
  const digitValue = (i: number) => digits[i] ?? 0;
  const setDigit = (i: number, v: number) =>
    setDigits((old) => {
      const next = Array.from({ length: digitCount }, (_, k) => old[k] ?? 0);
      next[i] = ((v % 10) + 10) % 10;
      return next;
    });

  return (
    <div
      className="explore-player explore-player--scene"
      data-holding={picked ?? undefined}
      ref={rootRef}
      style={avail ? ({ '--scene-avail': `${avail}px` } as React.CSSProperties) : undefined}
    >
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
        <button
          type="button"
          className="scene-flash"
          aria-pressed={flash}
          aria-label={pick(T.flash, locale)}
          title={pick(T.flash, locale)}
          onClick={() => {
            setFlash(true);
            window.setTimeout(() => setFlash(false), 1500);
          }}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" strokeWidth="2.2" />
            <path
              d="M15 15l5.5 5.5"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </header>

      <div className="scene-viewport" ref={viewportRef} data-pan={pan} onScroll={updatePan}>
        <span className="scene-pan scene-pan--left" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.6" />
          </svg>
        </span>
        <div
          className="explore-stage"
          style={{ aspectRatio: ratio }}
          data-overlay={overlay || flash ? 'on' : 'off'}
          data-has-image={image ? 'true' : 'false'}
        >
          {image && (
            <img
              className="explore-stage__bg"
              src={image}
              alt=""
              draggable={false}
              onLoad={(event) => {
                const img = event.currentTarget;
                if (img.naturalWidth && img.naturalHeight)
                  setRatio(`${img.naturalWidth} / ${img.naturalHeight}`);
                // Új helyszín: a kép közepéről indulunk, ha szélesebb a képernyőnél.
                requestAnimationFrame(() => {
                  const vp = viewportRef.current;
                  if (vp) vp.scrollLeft = (vp.scrollWidth - vp.clientWidth) / 2;
                  updatePan();
                });
              }}
            />
          )}
          {view.hotspots.map((h) => {
            const b = boxOf(h.area);
            const sprite = h.sprite ? resolveImage?.(h.sprite) : undefined;
            return (
              <div
                key={h.id}
                className="explore-hotspot-box"
                data-selected={selected === h.objectId || undefined}
                style={{
                  left: `${b.left}%`,
                  top: `${b.top}%`,
                  width: `${b.width}%`,
                  height: `${b.height}%`,
                }}
              >
                {sprite && <img className="explore-sprite" src={sprite} alt="" draggable={false} />}
                <button
                  type="button"
                  className="explore-hotspot"
                  aria-label={pick(h.name, locale)}
                  data-state={h.state}
                  style={{ clipPath: b.clip }}
                  onClick={() => tapObject(h.objectId)}
                >
                  {(overlay || flash) && <span>{pick(h.name, locale)}</span>}
                </button>
              </div>
            );
          })}
          {view.exits.map((e) => {
            const b = boxOf(e.area);
            const cx = b.left + b.width / 2;
            // A szélső ajtók címkéje az ajtó külső széléhez igazodik, hogy ne lógjon ki a képből.
            const edge = cx > 75 ? 'right' : cx < 25 ? 'left' : 'center';
            return (
              <button
                key={e.id}
                type="button"
                className="scene-exit"
                data-locked={e.locked}
                data-edge={edge}
                aria-disabled={e.locked}
                style={{
                  ...(edge === 'right'
                    ? { right: `${100 - (b.left + b.width)}%` }
                    : { left: `${edge === 'left' ? b.left : cx}%` }),
                  top: `${Math.min(92, Math.max(8, b.top + b.height / 2))}%`,
                }}
                onClick={() => act({ type: 'move', exitId: e.id })}
              >
                <span aria-hidden="true">➜</span> {pick(e.label, locale)}
              </button>
            );
          })}
          {figures.map(({ id, box }) => {
            const person = town!.people.find((x) => x.id === id)!;
            return (
              <button
                key={id}
                type="button"
                className="scene-figure"
                aria-label={`${pick(person.name, locale)} – ${pick(T.talkTo, locale)}`}
                aria-pressed={talkTo === id}
                style={{
                  left: `${box.left}%`,
                  top: `${box.top}%`,
                  width: `${box.width}%`,
                  height: `${box.height}%`,
                }}
                onClick={() => {
                  setSelected(null);
                  setSheet(null);
                  setTalkTo(talkTo === id ? null : id);
                }}
              >
                <img src={resolveImage!(person.portrait!)} alt="" draggable={false} />
              </button>
            );
          })}
        </div>
        <span className="scene-pan scene-pan--right" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22">
            <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.6" />
          </svg>
        </span>
      </div>

      {lastLine && (
        <div className="scene-caption" aria-live="polite" data-testid="caption">
          {log.slice(0, Math.min(batch, 3)).map((line, i) => (
            <p key={`${i}-${line}`}>{line}</p>
          ))}
        </div>
      )}

      <div className="scene-dock">
        {object ? (
          <section
            aria-label={pick(object.name, locale)}
            className="explore-panel scene-bubble scene-sheet"
          >
            <header className="scene-sheet__head">
              <h3>{pick(object.name, locale)}</h3>
              {closeButton}
            </header>
            <p className="scene-bubble__state">{pick(object.text, locale)}</p>
            <ul className="scene-bubble__verbs">
              {object.verbs.map((verb) => (
                <li key={verb}>
                  <button
                    type="button"
                    onClick={() => {
                      // A művelet után a lap bezárul: az eredmény a kép alatt olvasható, a jelenet szabad.
                      act({ type: 'interact', objectId: object.id, verb });
                      setSelected(null);
                    }}
                  >
                    {VERB_LABEL[verb][locale]}
                  </button>
                </li>
              ))}
              {object.useItems.map((itemId) => (
                <li key={itemId}>
                  <button
                    type="button"
                    onClick={() => {
                      act({ type: 'interact', objectId: object.id, verb: 'use', itemId });
                      setSelected(null);
                    }}
                  >
                    {VERB_LABEL.use[locale]}: {itemName(itemId)}
                  </button>
                </li>
              ))}
            </ul>
            {puzzle && puzzle.kind === 'sequence' && (
              <div
                className="explore-sequence"
                role="group"
                aria-label={pick(puzzle.prompt, locale)}
              >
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
                    act({
                      type: 'input',
                      objectId: object.id,
                      puzzleId: puzzle.id,
                      value: sequence,
                    });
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
            {puzzle && puzzle.kind === 'digits' && (
              <div className="scene-dials" role="group" aria-label={pick(puzzle.prompt, locale)}>
                <p>{pick(puzzle.prompt, locale)}</p>
                <div className="scene-dials__row">
                  {Array.from({ length: digitCount }, (_, i) => (
                    <div key={i} className="scene-dial">
                      <button
                        type="button"
                        aria-label={`${i + 1}. ${pick(T.digitUp, locale)}`}
                        onClick={() => setDigit(i, digitValue(i) + 1)}
                      >
                        ▲
                      </button>
                      <input
                        aria-label={`${i + 1}. ${pick(T.digit, locale)}`}
                        inputMode="numeric"
                        value={String(digitValue(i))}
                        onChange={(event) => {
                          const v = Number(event.target.value.replace(/\D/g, '').slice(-1) || '0');
                          setDigit(i, v);
                        }}
                        onFocus={(event) => event.target.select()}
                      />
                      <button
                        type="button"
                        aria-label={`${i + 1}. ${pick(T.digitDown, locale)}`}
                        onClick={() => setDigit(i, digitValue(i) - 1)}
                      >
                        ▼
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="scene-dials__try"
                  onClick={() =>
                    act({
                      type: 'input',
                      objectId: object.id,
                      puzzleId: puzzle.id,
                      value: Array.from({ length: digitCount }, (_, i) => digitValue(i)).join(''),
                    })
                  }
                >
                  {pick(T.tryCode, locale)}
                </button>
                <button type="button" onClick={() => act({ type: 'hint', puzzleId: puzzle.id })}>
                  {pick(T.hint, locale)}
                </button>
              </div>
            )}
            {puzzle && puzzle.kind === 'text' && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  act({ type: 'input', objectId: object.id, puzzleId: puzzle.id, value: answer });
                  setAnswer('');
                }}
              >
                <label>
                  {pick(puzzle.prompt, locale)}
                  <input value={answer} onChange={(event) => setAnswer(event.target.value)} />
                </label>
                <button type="submit">{pick(T.submit, locale)}</button>
                <button type="button" onClick={() => act({ type: 'hint', puzzleId: puzzle.id })}>
                  {pick(T.hint, locale)}
                </button>
              </form>
            )}
          </section>
        ) : town && talkTo && town.people.some((x) => x.id === talkTo) ? (
          <section
            className="scene-sheet scene-sheet--person"
            aria-label={pick(town.people.find((x) => x.id === talkTo)!.name, locale)}
          >
            <header className="scene-sheet__head">
              <h3 className="visually-hidden">
                {pick(town.people.find((x) => x.id === talkTo)!.name, locale)}
              </h3>
              <span style={{ flex: 1 }} />
              {closeButton}
            </header>
            <TownPanels
              view={town}
              locale={locale}
              act={act}
              focus={talkTo}
              resolveImage={resolveImage}
              only="person"
            />
          </section>
        ) : sheet ? (
          <section className="scene-sheet" aria-label={pick(SHEET_TITLE[sheet], locale)}>
            <header className="scene-sheet__head">
              <h3>{pick(SHEET_TITLE[sheet], locale)}</h3>
              {closeButton}
            </header>
            {sheet === 'people' && town && (
              <TownPanels
                view={town}
                locale={locale}
                act={(a) => {
                  act(a);
                }}
                resolveImage={resolveImage}
                only="people"
              />
            )}
            {sheet === 'wait' && town && (
              <TownPanels view={town} locale={locale} act={act} only="wait" />
            )}
            {sheet === 'journal' && (
              <>
                {town && <TownPanels view={town} locale={locale} act={act} only="journal" />}
                {log.length > 0 ? (
                  <section aria-label={pick(T.log, locale)} className="explore-log">
                    {log.slice(0, 12).map((line, i) => (
                      <p key={`${i}-${line}`}>{line}</p>
                    ))}
                  </section>
                ) : (
                  !town && <p className="scene-inventory__empty">{pick(T.noLog, locale)}</p>
                )}
              </>
            )}
            {sheet === 'list' && (
              <div className="explore-list">
                <ul>
                  {view.objects.map((o) => (
                    <li key={o.id}>
                      <button type="button" onClick={() => tapObject(o.id)}>
                        {pick(o.name, locale)}
                      </button>
                    </li>
                  ))}
                </ul>
                <h4>{pick(T.exits, locale)}</h4>
                <ul>
                  {view.exits.map((e) => (
                    <li key={e.id}>
                      <button
                        type="button"
                        aria-disabled={e.locked}
                        data-locked={e.locked}
                        onClick={() => {
                          setSheet(null);
                          act({ type: 'move', exitId: e.id });
                        }}
                      >
                        {pick(e.label, locale)}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {sheet === 'map' && (
              <SceneMap
                def={def}
                nodes={mapNodes}
                locale={locale}
                current={view.location.id}
                onTravel={(target) => {
                  setSheet(null);
                  travel(target);
                }}
              />
            )}
          </section>
        ) : null}

        {sceneInventory}

        <nav className="scene-tools" aria-label={pick(T.tools, locale)}>
          {mapNodes.length > 1 && (
            <ToolButton
              icon="map"
              label={pick(T.map, locale)}
              onClick={() => toggle('map')}
              pressed={sheet === 'map'}
            />
          )}
          {town && (
            <ToolButton
              icon="people"
              label={`${pick(T.here, locale)} (${town.people.length})`}
              onClick={() => toggle('people')}
              pressed={sheet === 'people'}
              badge={town.people.some((x) => x.topics.some((t) => t.fresh))}
            />
          )}
          {town && (
            <ToolButton
              icon="wait"
              label={pick(T.wait, locale)}
              onClick={() => toggle('wait')}
              pressed={sheet === 'wait'}
            />
          )}
          <ToolButton
            icon="journal"
            label={pick(T.journal, locale)}
            onClick={() => toggle('journal')}
            pressed={sheet === 'journal'}
          />
          <ToolButton
            icon="list"
            label={pick(T.listShort, locale)}
            onClick={() => toggle('list')}
            pressed={sheet === 'list'}
          />
        </nav>
      </div>
    </div>
  );
}
