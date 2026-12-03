import { describe, expect, it } from 'vitest';
import { explorationSchema, type ExplorationDef } from '../../src/engine/explore/schema';
import { validateExploration, type ExploreBookInfo } from '../../src/engine/explore/validate';
import { sampleExploration } from '../fixtures/exploreSample';

const book: ExploreBookInfo = {
  itemIds: ['rezkulcs', 'elem', 'lampa', 'lampa_mukodo'],
  chapterIds: ['szoba', 'vege'],
  hasClock: true,
  hasCharacter: true,
};
const mutate = (fn: (d: ExplorationDef) => void) => {
  const d = structuredClone(sampleExploration);
  fn(d);
  return explorationSchema.parse(d);
};
const errorsOf = (d: ExplorationDef, b = book) =>
  validateExploration(d, b).errors.map((e) => e.message);

describe('exploration validátor', () => {
  it('a mintafejezet hibátlan', () => {
    const d = { ...sampleExploration, locations: sampleExploration.locations };
    expect(validateExploration(d, { ...book, chapterIds: ['vege'] }).errors).toEqual([]);
  });

  it('hiányzó hivatkozásokat jelez (helyszín, objektum, tárgy, állapot, feladvány, fejezet)', () => {
    const m = errorsOf(
      mutate((d) => {
        d.locations[0].exits[0].to = 'nincs_hely';
        d.locations[0].hotspots[0].object = 'nincs_obj';
        d.objects[1].interactions[0].item = 'nincs_targy';
        d.objects[1].interactions[0].setState = 'nincs_allapot';
        d.objects[2].interactions[0].puzzle = 'nincs_feladvany';
        d.locations[0].exits[1].effects = [{ type: 'goToChapter', chapterId: 'nincs_fejezet' }];
      }),
    ).join('\n');
    for (const w of [
      'nincs_hely',
      'nincs_obj',
      'nincs_targy',
      'nincs_allapot',
      'nincs_feladvany',
      'nincs_fejezet',
    ])
      expect(m).toContain(w);
  });

  it('elérhetetlen helyszínt és hotspot nélküli objektumot jelez; hotspotless megengedett', () => {
    const d = mutate((x) => {
      x.locations.push({
        id: 'szigetszoba',
        title: { hu: 'Sziget' },
        image: 'images/s.jpg',
        exits: [],
        hotspots: [],
      });
      x.objects.push({
        id: 'arva',
        name: { hu: 'Árva' },
        initial: 'a',
        states: [{ id: 'a', text: { hu: 'x' } }],
        interactions: [],
      });
    });
    const m = errorsOf(d);
    expect(m.some((x) => x.includes('szigetszoba') && x.includes('nem érhető el'))).toBe(true);
    expect(m.some((x) => x.includes('arva') && x.includes('hotspot'))).toBe(true);
    const ok = mutate((x) => {
      x.objects.push({
        id: 'arva',
        name: { hu: 'Árva' },
        initial: 'a',
        states: [{ id: 'a', text: { hu: 'x' } }],
        interactions: [],
        hotspotless: true,
      });
    });
    expect(errorsOf(ok)).not.toEqual(expect.arrayContaining([expect.stringContaining('arva')]));
  });

  it('a moveTo hatás is élnek számít az elérhetőségnél', () => {
    const d = mutate((x) => {
      x.locations.push({
        id: 'titkos',
        title: { hu: 'Titkos' },
        image: 'images/t.jpg',
        exits: [],
        hotspots: [],
      });
      x.objects[0].interactions[0].effects = [{ type: 'moveTo', location: 'titkos' }];
    });
    expect(errorsOf(d).some((m) => m.includes('titkos'))).toBe(false);
  });

  it('óra és karakter modul nélkül a használatuk hiba', () => {
    const none = errorsOf(sampleExploration, {
      ...book,
      hasClock: false,
      hasCharacter: false,
    }).join('\n');
    expect(none).toContain('óra modul');
    expect(none).toContain('karakter modul');
  });

  it('a goToChapter csak a lista utolsó eleme lehet', () => {
    const d = mutate((x) => {
      x.locations[0].exits[1].effects = [
        { type: 'goToChapter', chapterId: 'vege' },
        { type: 'setFlag', flag: 'x' },
      ];
    });
    expect(errorsOf(d).some((m) => m.includes('utolsó eleme'))).toBe(true);
  });

  it('kötetlen feladványt és duplikált azonosítót jelez', () => {
    const d = mutate((x) => {
      x.objects[2].interactions = x.objects[2].interactions.filter((i) => i.verb !== 'input');
      x.objects.push({ ...x.objects[0] });
    });
    const m = errorsOf(d).join('\n');
    expect(m).toContain('input interakció');
    expect(m).toContain('többször szerepel');
  });

  it('figyelmeztet az átfedő alakzatokra és az árnyékolt interakcióra', () => {
    const d = mutate((x) => {
      x.locations[0].hotspots[1].area = { type: 'rect', x: 10, y: 10, w: 20, h: 20 };
      x.objects[0].interactions.push({ ...x.objects[0].interactions[0], id: 'huz_ketszer' });
    });
    const w = validateExploration(d, book)
      .warnings.map((x) => x.message)
      .join('\n');
    expect(w).toContain('átfedi');
    expect(w).toContain('árnyékolja');
  });

  it('a séma elutasítja a hibás interakciót (use item nélkül, próba kimenet nélkül)', () => {
    const bad = (fn: (d: ExplorationDef) => void) => {
      const d = structuredClone(sampleExploration);
      fn(d);
      return explorationSchema.safeParse(d).success;
    };
    expect(
      bad((d) => {
        d.objects[1].interactions[0].item = undefined;
      }),
    ).toBe(false);
    expect(
      bad((d) => {
        d.objects[2].interactions[1].failure = undefined;
      }),
    ).toBe(false);
    expect(
      bad((d) => {
        d.locations[0].exits[0].lockedText = undefined;
      }),
    ).toBe(false);
  });
});
