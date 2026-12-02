import { choose, continueLegacyRun } from './legacySave';
import { test, expect } from '@playwright/test';

test.describe('F6.4 – M1 ötperces prototípus (≥ 2 eltérő befejezés)', () => {
  test('végigjátszás az E2 (Tűz a jégen) befejezésig', async ({ page }) => {
    await continueLegacyRun(page, 'vass_dora', 'm1-e2');

    await expect(page.getByRole('heading', { name: 'Leszállás az Ébenholdon' })).toBeVisible();
    await choose(page, /főbejáraton/i);
    await choose(page, /lakókörlet felé/i);
    await choose(page, /Parancsnoki kártyát/i);
    await choose(page, /adótoronyba/i);
    await choose(page, /Dekódolod/i);
    await choose(page, /Szembesíted MÁRÁ-t/i);
    // Dóra Rövidzár kártyájával garantált siker a szerverteremben
    await choose(page, /Kártya: Rövidzár/i);
    await choose(page, /reaktor túlterhelését/i);
    await choose(page, /záródó rámpának/i);

    await expect(page.getByRole('heading', { name: 'Tűz a jégen' })).toBeVisible();
  });

  test('végigjátszás az E3 (Szállítmány) befejezésig', async ({ page }) => {
    await continueLegacyRun(page, 'vass_dora', 'm1-e3');

    await choose(page, /főbejáraton/i);
    await choose(page, /lakókörlet felé/i);
    await choose(page, /Parancsnoki kártyát/i);
    await choose(page, /adótoronyba/i);
    await choose(page, /Dekódolod/i);
    await choose(page, /Meghallgatod az ajánlatot/i);
    await choose(page, /Felkapod a mintatartályt/i);

    await expect(page.getByRole('heading', { name: 'Szállítmány' })).toBeVisible();
  });
});
