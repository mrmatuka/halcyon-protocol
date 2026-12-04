import { expect, test, type Page } from '@playwright/test';
import { openKalandpolc, openShelfBook } from './openKalandpolc';

const SHOTS = process.env.KP_SHOTS;
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

/** Koppintás a jelenetben egy tárgyra (a képen lévő gomb), majd egy igére a buborékban. */
async function tap(page: Page, object: string, verb?: string) {
  await page.locator('.explore-stage').getByRole('button', { name: object, exact: true }).click();
  if (verb)
    await page
      .getByRole('region', { name: object })
      .getByRole('button', { name: verb, exact: true })
      .click();
}
const verb = (page: Page, object: string, v: string) =>
  page.getByRole('region', { name: object }).getByRole('button', { name: v, exact: true }).click();
const go = (page: Page, exit: string) =>
  page
    .locator('.explore-stage')
    .getByRole('button', { name: new RegExp(exit) })
    .click();
const hold = (page: Page, item: string) =>
  page
    .getByRole('region', { name: 'Tárgyaim' })
    .getByRole('button', { name: new RegExp(item) })
    .click();

test('A tizenharmadik szoba: végigjátszható csak a képre kattintva', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 412, height: 915 });
  await openKalandpolc(page);
  await page.evaluate(() => localStorage.removeItem('kalandjatek:combined:tizenharmadik-szoba'));
  await openShelfBook(page, 'A tizenharmadik szoba');
  await page.getByRole('button', { name: /A vendég/ }).click();
  await page.getByRole('button', { name: 'Felállsz, és körülnézel' }).click();
  await expect(page.getByTestId('clock')).toHaveText('22:00');
  await shot(page, '01-eloscarnok');

  await tap(page, 'Perzsaszőnyeg', 'Megmozdít');
  await tap(page, 'Rézkulcs', 'Felvesz');
  await shot(page, '02-kulcs');
  await go(page, 'Dolgozó');
  // Kézbe vett tárgy + koppintás a tárgyra = használat.
  await hold(page, 'Rézkulcs');
  await tap(page, 'Íróasztal fiókja');
  await verb(page, 'Íróasztal fiókja', 'Felvesz');
  await tap(page, 'Festmény', 'Megmozdít');
  await tap(page, 'Széf');
  await shot(page, '03-szef');
  for (const [i, d] of [1, 3, 1, 1].entries())
    await page.getByRole('textbox', { name: `${i + 1}. számjegy` }).fill(String(d));
  await page.getByRole('button', { name: 'Kipróbálom' }).click();
  await expect(page.getByTestId('caption')).toContainText('kitárul');
  await tap(page, 'Vaskulcs', 'Felvesz');
  await go(page, 'Előcsarnok');
  await go(page, 'Fel a lépcsőn');
  await tap(page, 'Éjjeliszekrény', 'Kinyit');
  await tap(page, 'Zseblámpa', 'Felvesz');
  await shot(page, '04-haloszoba');
  await go(page, 'Le a lépcsőn');
  await go(page, 'Könyvtár');
  await tap(page, 'Földgömb', 'Kinyit');
  await tap(page, 'Elem', 'Felvesz');
  // Két tárgy egymás után = kombinálás.
  await hold(page, 'Zseblámpa');
  await hold(page, 'Elem');
  await expect(page.getByRole('region', { name: 'Tárgyaim' })).toContainText('Zseblámpa');
  await tap(page, 'Könyvespolc', 'Megmozdít');
  await shot(page, '05-konyvtar');
  await go(page, 'A titkos ajtón át');
  await tap(page, 'Kőoltár', 'Megvizsgál');
  await shot(page, '06-titkos');
  await go(page, 'Vissza a könyvtárba');
  await go(page, 'Előcsarnok');
  await go(page, 'Le a pincébe');
  await tap(page, 'Vasalt láda');
  for (const s of ['Hold', 'Csillag', 'Nap', 'Korona'])
    await page
      .getByRole('region', { name: 'Vasalt láda' })
      .getByRole('button', { name: new RegExp(s) })
      .click();
  await page.getByRole('button', { name: 'Megad' }).click();
  await expect(page.getByTestId('caption')).toContainText('kapukulcs');
  await shot(page, '07-pince');
  await tap(page, 'Kapukulcs', 'Felvesz');
  await go(page, 'Fel az előcsarnokba');
  await hold(page, 'Kapukulcs');
  await tap(page, 'Bejárati ajtó');
  await expect(page.getByRole('heading', { name: 'Szabadon' })).toBeVisible();
  await shot(page, '08-vege');
});
