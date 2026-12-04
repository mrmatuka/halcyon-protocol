import { describe, expect, it } from 'vitest';
import { placeFigures } from '../../src/ui/explore/placeFigures';

describe('placeFigures', () => {
  it('az alakok nem takarnak tárgyat és egymást sem', () => {
    const taken = [{ left: 40, top: 40, width: 20, height: 40 }];
    const out = placeFigures(['a', 'b', 'c'], taken);
    expect(out).toHaveLength(3);
    const all = [...taken, ...out.map((f) => f.box)];
    for (const [i, x] of all.entries())
      for (const y of all.slice(i + 1))
        expect(x.left + x.width <= y.left || y.left + y.width <= x.left).toBe(true);
  });
  it('ha nincs hely, az alak kimarad', () => {
    expect(placeFigures(['a'], [{ left: 0, top: 0, width: 100, height: 100 }])).toEqual([]);
  });
});
