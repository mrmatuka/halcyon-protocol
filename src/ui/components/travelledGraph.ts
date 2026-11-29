export interface TravelledEdge {
  from: string;
  to: string;
}

export function buildTravelledGraph(
  route: readonly string[],
  knownIds: ReadonlySet<string>,
) {
  const nodeIds = [...new Set(route)].filter((id) => knownIds.has(id)).reverse();
  const edges: TravelledEdge[] = [];
  const seen = new Set<string>();

  for (let index = 1; index < route.length; index++) {
    const from = route[index - 1];
    const to = route[index];
    if (!knownIds.has(from) || !knownIds.has(to)) continue;
    const key = JSON.stringify([from, to]);
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({ from, to });
  }

  return { nodeIds, edges };
}

const rowHeight = 72;
const attachment = 60;

export const travelledGraphLayout = { rowHeight, width: 64 };

export function travelledEdgePath(fromRow: number, toRow: number) {
  const from = (fromRow + 0.5) * rowHeight;
  const to = (toRow + 0.5) * rowHeight;
  if (fromRow === toRow) {
    return `M ${attachment} ${from - 8} C 22 ${from - 28}, 22 ${from + 28}, ${attachment} ${from + 8}`;
  }

  const forward = fromRow > toRow;
  const lane = (forward ? 36 : 26) - Math.min(Math.abs(fromRow - toRow) - 1, 3) * 5;
  const start = from + (forward ? -9 : 9);
  const end = to + (forward ? 9 : -9);
  return `M ${attachment} ${start} C ${lane} ${start}, ${lane} ${end}, ${attachment} ${end}`;
}
