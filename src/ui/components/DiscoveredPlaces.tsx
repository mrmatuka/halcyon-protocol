import type { StoryNode } from '../../engine/schema';
import { localizedLabel } from '../../platform/adventure';
import { useLanguage } from '../../platform/language';

export function DiscoveredPlaces({
  route,
  nodes,
  currentId,
}: {
  route: string[];
  nodes: Map<string, StoryNode>;
  currentId: string;
}) {
  const { locale, t } = useLanguage();
  const points = new Map(
    route.flatMap((id) => {
      const place = nodes.get(id)?.place;
      return place ? [[place.id, place] as const] : [];
    }),
  );
  type Place = NonNullable<StoryNode['place']>;
  const edges = new Map<string, { from: Place; to: Place }>();
  for (let index = 1; index < route.length; index++) {
    const from = nodes.get(route[index - 1])?.place;
    const to = nodes.get(route[index])?.place;
    if (from && to && from.id !== to.id) edges.set([from.id, to.id].sort().join(' '), { from, to });
  }
  const current = nodes.get(currentId)?.place?.id;
  return (
    <section aria-label={t('Felfedezett helyszínek', 'Discovered places')}>
      <div className="place-map">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {[...edges].map(([key, { from, to }]) => (
            <line key={key} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
          ))}
        </svg>
        {[...points.values()].map((place) => (
          <span
            className={
              place.id === current ? 'place-map-point place-map-current' : 'place-map-point'
            }
            aria-hidden="true"
            key={place.id}
            style={{ left: `${place.x}%`, top: `${place.y}%` }}
          >
            {localizedLabel(place.title, locale)}
          </span>
        ))}
      </div>
      <ul>
        {[...points.values()].map((place) => (
          <li key={place.id} aria-current={place.id === current ? 'location' : undefined}>
            {localizedLabel(place.title, locale)}
          </li>
        ))}
      </ul>
    </section>
  );
}
