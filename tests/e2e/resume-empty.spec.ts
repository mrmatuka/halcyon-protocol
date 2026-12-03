import { expect, test } from '@playwright/test';
import { openKalandpolc } from './openKalandpolc';

test('üres Folytatás fülön ajánlott könyv Kezdés gombbal látszik', async ({ page }) => {
  await openKalandpolc(page);
  await page
    .getByRole('navigation')
    .getByRole('button', { name: /Folytatás/ })
    .click();
  await expect(page.getByText('Nincs folyamatban lévő kalandod.')).toBeVisible();
  await expect(page.getByText(/Ajánlott kezdés/)).toBeVisible();
  await page.getByRole('button', { name: /^Kezdés – / }).click();
  await expect(page.getByRole('button', { name: 'Új játék', exact: true })).toBeVisible();
});
