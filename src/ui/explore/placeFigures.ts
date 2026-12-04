export type Box = { left: number; top: number; width: number; height: number };
const overlaps = (a: Box, b: Box) =>
  a.left < b.left + b.width &&
  b.left < a.left + a.width &&
  a.top < b.top + b.height &&
  b.top < a.top + a.height;

/**
 * Időhurok: a jelen lévő szereplők alakja a jelenet alsó felén, olyan helyen, ahol nem takar tárgyat,
 * kijáratot vagy kijárat-címkét. Ha nincs hely, az alak kimarad (a „Itt van” listában akkor is ott van).
 */
export function placeFigures(ids: string[], taken: Box[]): Array<{ id: string; box: Box }> {
  const W = 9;
  const H = 44;
  const top = 50;
  const busy = [...taken];
  const candidates = Array.from({ length: 59 }, (_, i) => 2 + i * 1.5).sort(
    (a, b) => Math.abs(a - 45) - Math.abs(b - 45),
  );
  const out: Array<{ id: string; box: Box }> = [];
  for (const id of ids) {
    const left = candidates.find(
      (x) => !busy.some((b) => overlaps({ left: x, top, width: W, height: H }, b)),
    );
    if (left === undefined) continue;
    const box = { left, top, width: W, height: H };
    busy.push(box);
    out.push({ id, box });
  }
  return out;
}
