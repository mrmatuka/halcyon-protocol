import { beforeEach, describe, expect, it } from 'vitest';
import { readBookFiles } from '../../tools/lib/bookTools';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import { dispatchHostAction, startBook } from '../../src/engine/host/host';
import { initialBookCore, loadBook } from '../../src/engine/host/loadBook';
import { resetEnginesForTest } from '../../src/engine/host/registry';

describe('fejezetes könyv: hordozható (profil) karakter', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerBuiltinEngines();
  });

  it('a saját karakter a magban customHero-ként indul, és a játék vele fut', () => {
    const loaded = loadBook(readBookFiles('adventures/_proba-szoba'));
    const base = loaded.book.view.heroes[0];
    const custom = {
      ...base,
      id: 'sajat',
      name: 'Saját Hős',
      stats: { ...base.stats, eletero: 9 },
    };
    const core = initialBookCore(loaded, custom.id, custom);
    expect(core.heroId).toBe('sajat');
    expect(core.customHero?.name).toBe('Saját Hős');
    expect(core.stats?.eletero).toBe(9);
    expect(core.maxHp).toBe(9);

    const host = startBook(loaded.book, core, 5);
    const r = dispatchHostAction(loaded.book, host, {
      chapterId: host.game.book.chapterId,
      action: { type: 'choose', choiceId: 'beljebb' },
    });
    expect(r.host.game.core.customHero?.id).toBe('sajat');
  });

  it('a könyv saját hőse változatlanul customHero nélkül indul', () => {
    const loaded = loadBook(readBookFiles('adventures/_proba-szoba'));
    expect(initialBookCore(loaded).customHero).toBeUndefined();
  });
});
