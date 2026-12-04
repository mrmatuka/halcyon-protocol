import { expect, test } from '@playwright/test';
import { openKalandpolc, openShelfBook } from './openKalandpolc';

test('Az üvegház: a polcról indul, a tetthelyről a kihallgatásra lehet menni', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kalandjatek:dev-books', '1'));
  await openKalandpolc(page);
  await page.evaluate(() => localStorage.removeItem('kalandjatek:combined:uveghaz'));
  await openShelfBook(page, 'Az üvegház');
  await page.getByRole('button', { name: /Kardos Bence/ }).click();
  for (const choice of [
    'Becsengetsz',
    'Figyeled, ki kire néz',
    'Lefekszel',
    'Nekilátsz: az üvegházzal kezded',
  ])
    await page.getByRole('button', { name: choice }).click();
  await expect(page.getByRole('heading', { name: 'Az üvegház', level: 2 })).toBeVisible();
  await expect(page.getByTestId('clock')).toHaveText('08:00');

  const room = page.getByRole('region', { name: 'Mit látok itt?' });
  await room.getByRole('button', { name: 'Ilona holtteste', exact: true }).click();
  await page
    .getByRole('region', { name: 'Ilona holtteste' })
    .getByRole('button', { name: 'Megvizsgál' })
    .click();
  await expect(page.getByTestId('clock')).toHaveText('08:40');

  await page.getByRole('button', { name: 'A hallba – kihallgatások' }).click();
  // Gáspár az első nap délután háromig nem beszélhető; Hanna igen.
  await page.getByRole('button', { name: /Vértessy Gáspár/ }).click();
  await expect(page.getByText(/nyugtatót adott neki/)).toBeVisible();
  await page.getByRole('button', { name: /Pap Hanna/ }).click();
  await page.getByRole('button', { name: /A boríték a tálcán \(új/ }).click();
  // Bence előtt Hanna megnyílik: a levél bizonyíték lesz.
  await page.getByRole('tab', { name: /^Bizonyítékok/ }).click();
  await expect(page.getByRole('button', { name: /Ilona levele Feketének/ })).toBeVisible();
});
