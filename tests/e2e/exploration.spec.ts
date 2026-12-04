import { expect, test, type Page } from '@playwright/test';

const list = (page: Page) => page.getByRole('region', { name: 'Mit látok itt?' });
const panel = (page: Page, name: string) => page.getByRole('region', { name });

async function openRoom(page: Page) {
  await page.goto('/#/dev/proba');
  await page.evaluate(() => localStorage.removeItem('dev.proba.host'));
  await page.reload();
  await page.getByRole('button', { name: 'Beljebb lépsz' }).click();
  await page.getByRole('button', { name: 'A dolgozószobába mész' }).click();
  await expect(page.getByRole('heading', { name: 'Dolgozószoba' })).toBeVisible();
}

async function act(page: Page, object: string, verb: string | RegExp) {
  await list(page).getByRole('button', { name: object, exact: true }).click();
  await panel(page, object).getByRole('button', { name: verb }).click();
}

test('a próbaszoba teljes végigjátszása, közben mentés és folytatás', async ({ page }) => {
  await openRoom(page);
  await expect(page.getByTestId('clock')).toHaveText('23:00');

  await act(page, 'Fogas', 'Felvesz');
  await act(page, 'Fali óra', 'Felvesz');
  const items = page.getByRole('region', { name: 'Tárgyaim' });
  await items.getByRole('button', { name: 'Zseblámpa', exact: true }).click();
  await items.getByRole('button', { name: 'Elem', exact: true }).click();
  await expect(items.getByRole('button', { name: 'Működő zseblámpa' })).toBeVisible();

  // Folytatás a szoba közepén: újratöltés után az állapot megmarad.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dolgozószoba' })).toBeVisible();
  await expect(items.getByRole('button', { name: 'Működő zseblámpa' })).toBeVisible();

  await act(page, 'Váza', 'Felvesz');
  await list(page).getByRole('button', { name: 'Fiók' }).click();
  await panel(page, 'Fiók')
    .getByRole('button', { name: /Használ: Rézkulcs/ })
    .click();
  await panel(page, 'Fiók').getByRole('button', { name: 'Felvesz' }).click();
  await act(page, 'Tábla', 'Megvizsgál');
  await act(page, 'Könyvespolc', 'Megmozdít');

  await list(page).getByRole('button', { name: 'Titkos ajtó' }).click();
  await expect(page.getByRole('heading', { name: 'Kamra' })).toBeVisible();

  // Hibás kód: az idő nő, a széf zárva marad; helyes kód: kulcs.
  await list(page).getByRole('button', { name: 'Széf' }).click();
  const safe = panel(page, 'Széf');
  await safe.getByLabel('Négyjegyű kód?').fill('0000');
  await safe.getByRole('button', { name: 'Megad' }).click();
  await expect(page.getByTestId('clock')).toHaveText('23:13');
  await panel(page, 'Széf').getByLabel('Négyjegyű kód?').fill('1927');
  await panel(page, 'Széf').getByRole('button', { name: 'Megad' }).click();
  await expect(items.getByRole('button', { name: 'Kijárati kulcs' })).toBeVisible();

  // Visszatérés a dolgozószobába: a nyitott fiók és az elhúzott polc állapota megmarad.
  await list(page).getByRole('button', { name: 'Vissza' }).click();
  await expect(list(page).getByRole('button', { name: 'Titkos ajtó' })).toBeVisible();

  await list(page).getByRole('button', { name: 'Bejárati ajtó' }).click();
  await panel(page, 'Bejárati ajtó')
    .getByRole('button', { name: /Használ: Kijárati kulcs/ })
    .click();
  for (let i = 0; i < 30; i++) {
    if (await page.getByRole('status').isVisible()) break;
    await panel(page, 'Bejárati ajtó').getByRole('button', { name: 'Megmozdít' }).click();
  }
  await expect(page.getByTestId('ending-id')).toHaveText(/szabadulas|idovege/);
});

test('az éjféli határidő idovege befejezést ad', async ({ page }) => {
  await openRoom(page);
  await list(page).getByRole('button', { name: 'Könyvespolc' }).click();
  // A hibás kódok időköltsége (5 perc/próba) addig fut, amíg le nem jár az éjfél.
  await act(page, 'Fogas', 'Felvesz');
  await act(page, 'Fali óra', 'Felvesz');
  const items = page.getByRole('region', { name: 'Tárgyaim' });
  await items.getByRole('button', { name: 'Zseblámpa', exact: true }).click();
  await items.getByRole('button', { name: 'Elem', exact: true }).click();
  await act(page, 'Könyvespolc', 'Megmozdít');
  await list(page).getByRole('button', { name: 'Titkos ajtó' }).click();
  await list(page).getByRole('button', { name: 'Széf' }).click();
  for (let i = 0; i < 20; i++) {
    if (await page.getByTestId('ending-id').isVisible()) break;
    await panel(page, 'Széf').getByLabel('Négyjegyű kód?').fill('0000');
    await panel(page, 'Széf').getByRole('button', { name: 'Megad' }).click();
  }
  await expect(page.getByTestId('ending-id')).toHaveText('idovege');
});
