import { useId, useState } from 'react';
import type { GameState, StoryNode } from '../../engine/schema';
import { localizedLabel } from '../../platform/adventure';
import type { Discoveries } from '../../platform/discoveries';
import { DiscoveredPlaces } from './DiscoveredPlaces';
import { useLanguage } from '../../platform/language';
import { ComicIcon } from './ComicIcon';
import { TravelledRouteGraph } from './TravelledRouteGraph';

export function AdventureProgress({
  state,
  nodes,
  onOpenMap,
  runs = [],
}: {
  state: GameState;
  nodes: StoryNode[];
  onOpenMap?: () => void;
  runs?: Discoveries;
}) {
  const { t, locale } = useLanguage();
  const labelId = useId();
  const [view, setView] = useState<'list' | 'graph' | 'places'>('list');
  const [mergeRuns, setMergeRuns] = useState(false);
  const [earlierHero, setEarlierHero] = useState('');
  const [groupChapters, setGroupChapters] = useState(false);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const route = state.route?.nodeIds ?? [state.nodeId];
  const partial = state.route?.partial ?? true;
  const total = nodes.filter((node) => node.kind === 'scene').length;
  const visited = [...new Set(route)].filter((id) => byId.get(id)?.kind === 'scene').length;
  const current = byId.get(state.nodeId);
  const past = runs.filter((run) => run.id !== state.runId);
  const hasPlaces = route.some((id) => byId.get(id)?.place);
  const showMap = onOpenMap === undefined;

  return (
    <section className="adventure-progress" aria-labelledby={labelId}>
      {showMap && <h2>{t('Bejárt útvonal', 'Route map')}</h2>}
      <div className="adventure-progress__summary">
        <div className="adventure-progress__meter">
          {current?.chapter && <strong>{localizedLabel(current.chapter, locale)}</strong>}
          <span id={labelId}>
            {partial
              ? t('Rögzített jelenetek', 'Scenes recorded')
              : t('Felfedezett jelenetek', 'Scenes discovered')}{' '}
            ·{' '}
            <strong>
              {visited} / {total}
            </strong>
          </span>
          {total > 0 && (
            <progress
              aria-labelledby={labelId}
              aria-valuetext={t(
                `${visited} a(z) ${total} jelenetből`,
                `${visited} of ${total} scenes`,
              )}
              value={visited}
              max={total}
            />
          )}
        </div>
        {onOpenMap && (
          <button type="button" className="btn btn--secondary" onClick={onOpenMap}>
            <ComicIcon name="map" /> {t('Térkép', 'Map')}
          </button>
        )}
      </div>
      {showMap && (
        <>
          {state.endingId !== null && <p>{t('Befejezés elérve', 'Ending reached')}</p>}
          {partial && (
            <p className="muted">
              {t(
                'Régi mentésből folytatod. A térkép a betöltött helyszíntől mutatja az útvonalat.',
                'You continued an older save. The map shows your route from the loaded location.',
              )}
            </p>
          )}
          <div
            className="travelled-graph__controls"
            role="group"
            aria-label={t('Térkép nézete', 'Map view')}
          >
            <button
              type="button"
              className="btn btn--secondary"
              aria-pressed={view === 'list'}
              aria-label={t('Útvonallista', 'Route list')}
              onClick={() => setView('list')}
            >
              <span aria-hidden="true">{t('Lista', 'List')}</span>
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              aria-pressed={view === 'graph'}
              aria-label={t('Útvonalgráf', 'Route graph')}
              onClick={() => setView('graph')}
            >
              <span aria-hidden="true">{t('Gráf', 'Graph')}</span>
            </button>
            {hasPlaces && (
              <button
                type="button"
                className="btn btn--secondary"
                aria-pressed={view === 'places'}
                aria-label={t('Helyszíntérkép', 'Location map')}
                onClick={() => setView('places')}
              >
                <span aria-hidden="true">{t('Helyszínek', 'Places')}</span>
              </button>
            )}
          </div>
          {view === 'places' && hasPlaces ? (
            <DiscoveredPlaces route={route} nodes={byId} currentId={state.nodeId} />
          ) : view === 'graph' ? (
            <>
              {past.length > 0 && (
                <label>
                  <input
                    type="checkbox"
                    checked={mergeRuns}
                    onChange={(event) => setMergeRuns(event.target.checked)}
                  />
                  {t('Korábbi menetek felfedezései', 'Discoveries from earlier runs')}
                </label>
              )}
              {mergeRuns && past.length > 0 && (
                <label className="editor-field">
                  {t('Korábbi hősök', 'Earlier heroes')}
                  <select
                    value={earlierHero}
                    onChange={(event) => setEarlierHero(event.target.value)}
                  >
                    <option value="">{t('Összes hős', 'All heroes')}</option>
                    {[...new Set(past.map((run) => run.hero))].map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                </label>
              )}
              <TravelledRouteGraph
                route={route}
                nodes={byId}
                currentId={state.nodeId}
                earlierRoutes={
                  mergeRuns
                    ? past
                        .filter((run) => !earlierHero || run.hero === earlierHero)
                        .map((run) => run.route)
                    : []
                }
              />
            </>
          ) : (
            <>
              {current?.chapter && (
                <label>
                  <input
                    type="checkbox"
                    checked={groupChapters}
                    onChange={(event) => setGroupChapters(event.target.checked)}
                  />
                  {t('Csoportosítás felvonásonként', 'Group by chapter')}
                </label>
              )}
              <RouteHistory route={route} nodes={byId} grouped={groupChapters} />
            </>
          )}
        </>
      )}
    </section>
  );
}

function RouteHistory({
  route,
  nodes,
  grouped,
}: {
  route: string[];
  nodes: ReadonlyMap<string, StoryNode>;
  grouped: boolean;
}) {
  const { t, locale } = useLanguage();
  const entries = route.map((id, index) => ({ id, index })).reverse();
  const groups: { title: string; entries: typeof entries }[] = [];
  for (const entry of entries) {
    const chapter = nodes.get(entry.id)?.chapter;
    const title = chapter ? localizedLabel(chapter, locale) : t('Egyéb jelenetek', 'Other scenes');
    const previous = groups.at(-1);
    if (!previous || previous.title !== title) groups.push({ title, entries: [entry] });
    else previous.entries.push(entry);
  }
  const list = (visible: typeof entries) => (
    <ol
      className="adventure-route"
      role="list"
      reversed
      aria-label={t('Útvonal, legutóbbi helyszín felül', 'Route, latest location first')}
    >
      {visible.map(({ id, index }) => {
        const node = nodes.get(id);
        const current = index === route.length - 1;
        return (
          <li key={index} aria-current={current ? 'step' : undefined}>
            {node ? (
              <details>
                <summary>{node.title}</summary>
                <p>{node.text}</p>
              </details>
            ) : (
              <span>{t('Korábbi helyszín', 'Earlier location')}</span>
            )}
            {current && <strong>{t('Itt tartasz', 'You are here')}</strong>}
          </li>
        );
      })}
    </ol>
  );
  return grouped
    ? groups.map((group, index) => (
        <details key={group.entries[0].index} open={index === 0 || undefined}>
          <summary>{group.title}</summary>
          {list(group.entries)}
        </details>
      ))
    : list(entries);
}
