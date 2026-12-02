import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { storySchema } from '../../src/engine/schema';
import { illustrationsSchema } from '../../src/platform/adventure';

describe('F7.4 – Csomópont-illusztrációk megléte és alt-szövegek', () => {
  it('minden csomóponthoz tartozik bejegyzés, nem üres alt-szöveg és létező képfájl', () => {
    const story = storySchema.parse(
      JSON.parse(readFileSync('adventures/csendes-jel/nodes.json', 'utf8')),
    );
    const illustrations = illustrationsSchema.parse(
      JSON.parse(readFileSync('adventures/csendes-jel/illustrations.json', 'utf8')),
    );

    const byNode = new Map(illustrations.map((i) => [i.nodeId, i]));
    expect(byNode.size).toBe(illustrations.length);

    for (const node of story.nodes) {
      const entry = byNode.get(node.id);
      expect(entry, `Hiányzó illusztráció-bejegyzés: ${node.id}`).toBeDefined();
      expect(entry!.alt.trim().length).toBeGreaterThan(5);
      const diskPath = `adventures/csendes-jel/images/${entry!.file}`;
      expect(existsSync(diskPath), `Hiányzó képfájl: ${diskPath}`).toBe(true);
      expect(statSync(diskPath).size).toBeGreaterThan(1000);
    }
  });

  it('az opcionális focus csak biztonságos object-position értéket fogad el', () => {
    const base = { nodeId: 'n01', file: 'a.png', alt: 'Hosszabb alt szöveg' };
    for (const focus of ['center top', '50% 20%', 'left']) {
      expect(illustrationsSchema.parse([{ ...base, focus }])[0].focus).toBe(focus);
    }
    for (const focus of ['url(x)', 'center; color: red', '120%%', '']) {
      expect(() => illustrationsSchema.parse([{ ...base, focus }])).toThrow();
    }
    expect(illustrationsSchema.parse([base])[0].focus).toBeUndefined();
  });
});
