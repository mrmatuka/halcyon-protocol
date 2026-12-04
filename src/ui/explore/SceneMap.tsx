import { useState } from 'react';
import type { ExplorationDef, Localized } from '../../engine/explore/schema';
import { routeTo } from './routeTo';

type Locale = 'hu' | 'en';
const pick = (t: Localized, locale: Locale) => (locale === 'en' && t.en ? t.en : t.hu);

export interface MapNode {
  id: string;
  title: Localized;
  x: number;
  y: number;
  status: string;
}

const T = {
  here: { hu: 'Itt vagy', en: 'You are here' },
  go: { hu: 'Odamegyek', en: 'Go there' },
  min: { hu: 'perc', en: 'min' },
  pickPlace: {
    hu: 'Koppints egy helyre: megmutatom, mennyi idő odaérni.',
    en: 'Tap a place to see how long it takes to get there.',
  },
  places: { hu: 'Helyek', en: 'Places' },
  noRoute: { hu: 'Innen most nem vezet oda ismert út.', en: 'No known way leads there from here.' },
};

/** Teljes képernyős térkép: a helyek koppinthatók, az utak vonalak; a célra koppintva odasétálsz. */
export function SceneMap({
  def,
  nodes,
  locale,
  current,
  onTravel,
}: {
  def: Pick<ExplorationDef, 'locations'>;
  nodes: MapNode[];
  locale: Locale;
  current: string;
  onTravel: (exits: string[]) => void;
}) {
  const [target, setTarget] = useState<string | null>(null);
  const known = new Set(nodes.map((n) => n.id));
  // A szerzői koordinátákat a teljes mezőre terítjük, hogy a helyek ne álljanak egy csomóban.
  const span = (vals: number[]) => {
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    return (v: number) => (hi - lo < 1 ? 50 : ((v - lo) / (hi - lo)) * 100);
  };
  const sx = span(nodes.map((n) => n.x));
  const sy = span(nodes.map((n) => n.y));
  const spread = nodes.map((n) => ({ ...n, x: sx(n.x), y: sy(n.y) }));
  const pos = new Map(spread.map((n) => [n.id, n]));
  const edges = new Set<string>();
  for (const l of def.locations)
    for (const e of l.exits)
      if (known.has(l.id) && known.has(e.to)) edges.add([l.id, e.to].sort().join('|'));
  const route = target ? routeTo(def, current, target, known) : null;
  const targetNode = target ? pos.get(target) : undefined;
  return (
    <div className="scene-map">
      <div className="scene-map__board" data-testid="minimap">
        <div className="scene-map__field">
          <svg
            className="scene-map__roads"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {[...edges].map((key) => {
              const [a, b] = key.split('|').map((id) => pos.get(id)!);
              const onRoute =
                route &&
                [current, ...routeStops(def, current, route.exits)].some(
                  (id, i, arr) => arr[i + 1] && [id, arr[i + 1]].sort().join('|') === key,
                );
              return (
                <line
                  key={key}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  data-route={onRoute || undefined}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          </svg>
          {/* A feliratok külön rétegben, a pontok alatt: nem fogják el a koppintást. */}
          {spread.map((n) => (
            <span
              key={`l-${n.id}`}
              className="scene-map__label"
              data-status={n.id === current ? 'current' : n.status}
              data-selected={target === n.id || undefined}
              style={{ left: `${n.x}%`, top: `${n.y}%` }}
              aria-hidden="true"
            >
              {pick(n.title, locale)}
            </span>
          ))}
          {spread.map((n) => (
            <button
              key={n.id}
              type="button"
              className="scene-map__node"
              aria-label={pick(n.title, locale)}
              data-status={n.id === current ? 'current' : n.status}
              aria-pressed={target === n.id}
              style={{ left: `${n.x}%`, top: `${n.y}%` }}
              onClick={() => setTarget(n.id === current ? null : n.id)}
            >
              <span className="scene-map__dot" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
      <ul className="scene-map__places" aria-label={pick(T.places, locale)}>
        {spread
          .filter((n) => n.id !== current)
          .map((n) => (
            <li key={n.id}>
              <button
                type="button"
                aria-pressed={target === n.id}
                onClick={() => setTarget(target === n.id ? null : n.id)}
              >
                {pick(n.title, locale)}
              </button>
            </li>
          ))}
      </ul>
      <div className="scene-map__bar" aria-live="polite">
        {!targetNode ? (
          <p>{pick(T.pickPlace, locale)}</p>
        ) : route ? (
          <>
            <p>
              <strong>{pick(targetNode.title, locale)}</strong> · {route.minutes}{' '}
              {pick(T.min, locale)}
            </p>
            <button type="button" className="scene-map__go" onClick={() => onTravel(route.exits)}>
              {pick(T.go, locale)}
            </button>
          </>
        ) : (
          <p>{pick(T.noRoute, locale)}</p>
        )}
      </div>
    </div>
  );
}

function routeStops(
  def: Pick<ExplorationDef, 'locations'>,
  from: string,
  exits: string[],
): string[] {
  const stops: string[] = [];
  let at = from;
  for (const id of exits) {
    const e = def.locations.find((l) => l.id === at)?.exits.find((x) => x.id === id);
    if (!e) break;
    stops.push(e.to);
    at = e.to;
  }
  return stops;
}
