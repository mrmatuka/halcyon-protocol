import { describe, expect, it } from 'vitest';
import { buildTravelledGraph, travelledEdgePath } from '../../../src/ui/components/travelledGraph';

describe('travelled route graph', () => {
  it('includes only visited scenes and directed transitions from the recorded route', () => {
    expect(
      buildTravelledGraph(
        ['part', 'torony', 'part', 'reve', 'part', 'torony'],
        new Set(['part', 'torony', 'reve', 'hidden']),
      ),
    ).toEqual({
      nodeIds: ['reve', 'torony', 'part'],
      edges: [
        { from: 'part', to: 'torony' },
        { from: 'torony', to: 'part' },
        { from: 'part', to: 'reve' },
        { from: 'reve', to: 'part' },
      ],
    });
  });

  it('does not bridge a missing scene or add an edge to an older single-scene save', () => {
    const known = new Set(['part', 'reve']);
    expect(buildTravelledGraph(['part', 'removed', 'reve'], known)).toEqual({
      nodeIds: ['reve', 'part'],
      edges: [],
    });
    expect(buildTravelledGraph(['reve'], known)).toEqual({ nodeIds: ['reve'], edges: [] });
  });

  it('retains visited self-transitions and draws a finite loop', () => {
    expect(buildTravelledGraph(['part', 'part'], new Set(['part'])).edges).toEqual([
      { from: 'part', to: 'part' },
    ]);
    expect(travelledEdgePath(0, 0)).toBe('M 60 28 C 22 8, 22 64, 60 44');
  });
});
