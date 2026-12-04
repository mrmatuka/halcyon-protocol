import { useState } from 'react';
import { explorationView, type ExplorationState } from '../../engine/explore/engine';
import type { ExplorationDef, Localized, Shape, Verb } from '../../engine/explore/schema';
import { dispatchHostAction, hostActions, type Book, type HostState } from '../../engine/host/host';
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
  overlay,
}: ExplorationPlayerProps) {
  const { game } = host;
  const chapterId = game.book.chapterId;
  const chapter = book.chapters[chapterId];
  const [selected, setSelected] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [log, setLog] = useState<string[]>([]);
  const itemName = (id: string) => book.view.items.find((i) => i.id === id)?.name ?? id;

  const say = (events: EngineEvent[]) => {
    const lines: string[] = [];
    for (const e of events) {
      if (e.type === 'message') lines.push(pick(e.text, locale));
      else if (e.type === 'check')
        lines.push(pick(e.result.success ? T.checkOk : T.checkFail, locale));
      else if (e.type === 'itemGained') lines.push(`+ ${itemName(e.itemId)}`);
      else if (e.type === 'itemLost') lines.push(`− ${itemName(e.itemId)}`);
      else if (e.type === 'deadline') lines.push(pick(T.deadline, locale));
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
    const choices = hostActions(book, host);
    return (
      <div className="explore-player">
        <h2>{node?.title}</h2>
        <p>{node?.kind === 'scene' || node?.kind === 'ending' ? node.text : ''}</p>
        <ul>
          {choices.map(({ action }) => {
            const id = String(action.choiceId);
            const choice =
              node?.kind === 'scene' ? node.choices.find((c) => c.id === id) : undefined;
            return (
              <li key={id}>
                <button type="button" onClick={() => act(action)}>
                  {choice?.text ?? id}
                </button>
              </li>
            );
          })}
        </ul>
        {logView}
      </div>
    );
  }

  const def = chapter.def as ExplorationDef;
  const state = game.book.chapters[chapterId].state as ExplorationState;
  const view = explorationView(def, game.core, state, book.view);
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
          {puzzle && (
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
          <button type="button" onClick={() => setSelected(null)}>
            {pick(T.close, locale)}
          </button>
        </section>
      )}

      {inventory}
      {view.map.length > 1 && (
        <section aria-label={pick(T.map, locale)} className="explore-map">
          <h3>{pick(T.map, locale)}</h3>
          <ul>
            {view.map.map((m) => (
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
