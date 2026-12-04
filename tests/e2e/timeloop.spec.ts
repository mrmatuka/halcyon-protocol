import { expect, test, type Page } from '@playwright/test';
import { openKalandpolc, openShelfBook } from './openKalandpolc';

async function openTown(page: Page) {
  await page.addInitScript(() => localStorage.setItem('kalandjatek:dev-books', '1'));
  await openKalandpolc(page);
  await page.evaluate(() => localStorage.removeItem('kalandjatek:combined:proba-varos'));
  await openShelfBook(page, 'Próbaváros');
  await page.getByRole('button', { name: /Rozs Dániel/ }).click();
  await page.getByRole('button', { name: 'Kilépsz az állomásra' }).click();
  await expect(page.getByRole('heading', { name: 'Állomás' })).toBeVisible();
}

test('időhurok: tudás a hurkokon át, menetrend-napló, megoldás a második hurokban', async ({
  page,
}) => {
  await openTown(page);
  await expect(page.getByTestId('loop')).toHaveText('1. hurok');
  await expect(page.getByTestId('clock')).toHaveText('06:00');
  await page.getByRole('button', { name: 'A főtérre' }).click();

  const here = page.getByRole('region', { name: 'Itt van' });
  await here.getByRole('button', { name: /A zsilip \(új/ }).click();
  await expect(here.getByText('Négy-kettő-hét', { exact: false })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Amit tudok' })).toContainText('A zsilip kódja');

  // Kivárja a napot: 23:59-kor újrakezdődik.
  const wait = page.getByRole('region', { name: 'Várakozás' }).getByRole('button', {
    name: 'Vársz 60 perc',
  });
  for (let i = 0; i < 18; i++) {
    if ((await page.getByTestId('loop').textContent()) === '2. hurok') break;
    await wait.click();
  }
  await expect(page.getByTestId('loop')).toHaveText('2. hurok');
  await expect(page.getByTestId('clock')).toHaveText('06:00');
  await expect(page.getByRole('heading', { name: 'Állomás' })).toBeVisible();
  await expect(page.getByText(/Újra reggel van/)).toBeVisible();
  // A tudás és a menetrend megmaradt.
  await expect(page.getByRole('list', { name: 'Amit tudok' })).toContainText('A zsilip kódja');
  await page.getByText('Menetrend', { exact: true }).click();
  await expect(page.getByRole('table', { name: 'Menetrend' })).toContainText('Kovács, a gátőr');

  // Mentés: újratöltés után ugyanitt.
  await page.reload();
  await openShelfBook(page, 'Próbaváros');
  await expect(page.getByTestId('loop')).toHaveText('2. hurok');

  await page.getByRole('button', { name: 'A főtérre' }).click();
  await page.getByRole('button', { name: 'Fel a gátra' }).click();
  await page
    .getByRole('region', { name: 'Mit látok itt?' })
    .getByRole('button', { name: 'Zsilipkerék' })
    .click();
  await page.getByRole('textbox').fill('427');
  await page.getByRole('button', { name: 'Megad' }).click();
  await expect(page.getByRole('heading', { name: 'Hajnal' })).toBeVisible();
});

for (const size of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]) {
  test(`időhurok ${size.width}×${size.height}: nincs vízszintes túlcsordulás`, async ({ page }) => {
    await page.setViewportSize(size);
    await openTown(page);
    await page.getByRole('button', { name: 'A főtérre' }).click();
    await expect(page.getByRole('region', { name: 'Itt van' })).toBeVisible();
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(size.width);
  });
}
