import { expect, test } from '@playwright/test';
import { choose, continueLegacyRun } from './legacySave';

test('a befejezésnél összegzés látszik: jelenetek, életerő, megtalált befejezések', async ({ page }) => {
  await continueLegacyRun(page, 'vass_dora', 'e2e-e1');
  await choose(page, /főbejáraton/i);
  await choose(page, /lakókörlet felé/i);
    await choose(page, /Parancsnoki kártyát/i);
    await choose(page, /adótoronyba/i);
    await choose(page, /Dekódolod/i);
    await choose(page, /Szembesíted MÁRÁ-t/i);
    await choose(page, /Kártya: Rövidzár/i);
    // Csendes távozás (nem robbantja fel az állomást -> E1)
    await choose(page, /csendben elindulsz kifelé/i);
    await choose(page, /záródó rámpának/i);
  await expect(page.getByRole('heading', { name: 'Néma menekülés' })).toBeVisible();
  const summary = page.getByRole('region', { name: 'Összegzés' });
  await expect(summary).toBeVisible();
  await expect(summary.getByText('Jelenetek')).toBeVisible();
  await expect(summary.getByText('Életerő')).toBeVisible();
  await expect(summary.getByRole('heading', { name: /Megtalált befejezések · 1 \//})).toBeVisible();
});
