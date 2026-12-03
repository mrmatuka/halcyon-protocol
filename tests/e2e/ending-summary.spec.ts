import { expect, test } from '@playwright/test';
import { choose, continueLegacyRun } from './legacySave';

test('a befejezésnél összegzés látszik: jelenetek, életerő, megtalált befejezések', async ({
  page,
}) => {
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
  await expect(
    summary.getByRole('heading', { name: /Megtalált befejezések · 1 \// }),
  ).toBeVisible();
});

test('a befejezésnél új játék ugyanazzal a hőssel és visszalépés az elágazáshoz', async ({
  page,
}) => {
  await continueLegacyRun(page, 'vass_dora', 'e2e-e1b');
  await choose(page, /főbejáraton/i);
  await choose(page, /lakókörlet felé/i);
  await choose(page, /Parancsnoki kártyát/i);
  await choose(page, /adótoronyba/i);
  await choose(page, /Dekódolod/i);
  await choose(page, /Szembesíted MÁRÁ-t/i);
  await choose(page, /Kártya: Rövidzár/i);
  await choose(page, /csendben elindulsz kifelé/i);
  await choose(page, /záródó rámpának/i);
  await expect(page.getByRole('heading', { name: 'Néma menekülés' })).toBeVisible();
  const next = page.getByRole('button', { name: 'Tovább a történetben' });
  if (await next.isVisible()) await next.click();
  await page.getByRole('button', { name: 'Vissza az elágazáshoz' }).click();
  await expect(page.getByRole('heading', { name: 'Néma menekülés' })).toBeHidden();
  await expect(page.getByRole('article').getByRole('heading', { level: 1 })).toBeVisible();
});

test('az új játék ugyanazzal a hőssel az első jelenetre dob vissza', async ({ page }) => {
  await continueLegacyRun(page, 'vass_dora', 'e2e-e1c');
  await choose(page, /főbejáraton/i);
  await choose(page, /lakókörlet felé/i);
  await choose(page, /Parancsnoki kártyát/i);
  await choose(page, /adótoronyba/i);
  await choose(page, /Dekódolod/i);
  await choose(page, /Szembesíted MÁRÁ-t/i);
  await choose(page, /Kártya: Rövidzár/i);
  await choose(page, /csendben elindulsz kifelé/i);
  await choose(page, /záródó rámpának/i);
  const next = page.getByRole('button', { name: 'Tovább a történetben' });
  if (await next.isVisible()) await next.click();
  await page.getByRole('button', { name: 'Új játék ugyanezzel a hőssel' }).click();
  await expect(page.getByRole('heading', { name: 'Leszállás az Ébenholdon' })).toBeVisible();
});
