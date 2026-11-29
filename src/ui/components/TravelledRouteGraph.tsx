import { useId, useState } from 'react';
import type { StoryNode } from '../../engine/schema';
import { useLanguage } from '../../platform/language';
import { buildTravelledGraph, travelledEdgePath, travelledGraphLayout } from './travelledGraph';

export function TravelledRouteGraph({
  route,
  nodes,
  currentId,
  earlierRoutes = [],
  onSelect,
}: {
  route: string[];
  nodes: ReadonlyMap<string, StoryNode>;
  currentId: string;
  earlierRoutes?: string[][];
  onSelect?: (id: string) => void;
}) {
  const { t } = useLanguage();
  const markerId = useId();
  const detailId = useId();
  const [previewId, setPreviewId] = useState<string>();
  const { nodeIds, edges } = buildTravelledGraph(route, new Set(nodes.keys()), earlierRoutes);
  const rows = new Map(nodeIds.map((id, index) => [id, index]));
  const { rowHeight, width } = travelledGraphLayout;
  const height = nodeIds.length * rowHeight;
  const preview = previewId && rows.has(previewId) ? nodes.get(previewId) : undefined;
  const destinations = new Map<string, string[]>();
  for (const { from, to } of edges) {
    const existing = destinations.get(from) ?? [];
    existing.push(nodes.get(to)!.title);
    destinations.set(from, existing);
  }

  return (
    <div className="travelled-graph">
      <p className="muted">
        {onSelect
          ? t(
              'A nyilak a jelenetek kimeneteit mutatják. Válassz jelenetet a szerkesztéséhez.',
              'Arrows show scene outcomes. Select a scene to edit it.',
            )
          : t(
              'A nyilak a ténylegesen megtett utakat jelölik. Egy jelenet megnyitásával visszaolvashatod a szövegét.',
              'Arrows show paths you actually took. Open a scene to reread its text.',
            )}
      </p>
      <div className="travelled-graph__scroll">
        <div className="travelled-graph__plot">
          <svg width={width} height={height} aria-hidden="true" focusable="false">
            <defs>
              <marker
                id={markerId}
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
                markerUnits="userSpaceOnUse"
              >
                <path d="M 0 0 L 8 4 L 0 8 Z" fill="currentColor" />
              </marker>
            </defs>
            {edges.map(({ from, to }) => (
              <path
                key={JSON.stringify([from, to])}
                d={travelledEdgePath(rows.get(from)!, rows.get(to)!)}
                markerEnd={`url(#${markerId})`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
            ))}
          </svg>
          <ul
            className="travelled-graph__nodes"
            style={{ gridAutoRows: `${rowHeight}px` }}
            aria-label={
              onSelect
                ? t('Szerzői történetgráf', 'Author story graph')
                : t('Felfedezett útvonalgráf', 'Discovered route graph')
            }
            role="list"
          >
            {nodeIds.map((id) => {
              const title = nodes.get(id)!.title;
              const current = id === currentId;
              const next = destinations.get(id);
              return (
                <li key={id}>
                  <button
                    type="button"
                    className="btn btn--secondary travelled-graph__node"
                    aria-current={current ? 'step' : undefined}
                    aria-expanded={previewId === id}
                    aria-controls={previewId === id ? detailId : undefined}
                    title={title}
                    onClick={() =>
                      onSelect ? onSelect(id) : setPreviewId(previewId === id ? undefined : id)
                    }
                  >
                    <span className="travelled-graph__title">{title}</span>
                    {current && <strong>{t('Itt tartasz', 'You are here')}</strong>}
                  </button>
                  {next && (
                    <span className="travelled-graph__accessible-edge">
                      {onSelect
                        ? t('Célok', 'Destinations')
                        : t('Innen bejárt célok', 'Travelled destinations from here')}
                      : {next.join(', ')}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {preview && (
        <section className="travelled-graph__preview" id={detailId} aria-label={preview.title}>
          <h3>{preview.title}</h3>
          {preview.text.split('\n').map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </section>
      )}
    </div>
  );
}
