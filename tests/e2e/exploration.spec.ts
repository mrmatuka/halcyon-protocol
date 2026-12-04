import { expect, test, type Page } from '@playwright/test';
import { openKalandpolc, openShelfBook } from './openKalandpolc';

const list = (page: Page) => page.getByRole('region', { name: 'Mit látok itt?' });
const panel = (page: Page, name: string) => page.getByRole('region', { name });

async function openRoom(page: Page) {
  await page.addInitScript(() => localStorage.setItem('kalandjatek:dev-books', '1'));
  await openKalandpolc(page);
  await page.evaluate(() => localStorage.removeItem('kalandjatek:combined:proba-szoba'));
  await openShelfBook(page, 'Próbaszoba');
  await page.getByRole('button', { name: /Próba Hős/ }).click();
  await page.getByRole('button', { name: 'Beljebb lépsz' }).click();
  await page.getByRole('button', { name: 'A dolgozószobába mész' }).click();
  await expect(page.getByRole('heading', { name: 'Dolgozószoba' })).toBeVisible();
}

async function act(page: Page, object: string, verb: string | RegExp) {
  await list(page).getByRole('button', { name: object, exact: true }).click();
  await panel(page, object).getByRole('button', { name: verb }).click();
}

test('a próbaszoba a polcról indítva végigjátszható, v2 mentéssel folytatható', async ({
  page,
}) => {
  await openRoom(page);
  await expect(page.getByTestId('clock')).toHaveText('23:00');

  await act(page, 'Fogas', 'Felvesz');
  await act(page, 'Fali óra', 'Felvesz');
  const items = page.getByRole('region', { name: 'Tárgyaim' });
  await items.getByRole('button', { name: 'Zseblámpa', exact: true }).click();
  await items.getByRole('button', { name: 'Elem', exact: true }).click();
  await expect(items.getByRole('button', { name: 'Működő zseblámpa' })).toBeVisible();

  // Folytatás a szoba közepén: újratöltés után a polcról újra megnyitva az állapot megmarad (v2 mentés).
  await page.reload();
  await openShelfBook(page, 'Próbaszoba');
  await expect(page.getByRole('heading', { name: 'Dolgozószoba' })).toBeVisible();
  await expect(items.getByRole('button', { name: 'Működő zseblámpa' })).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem('kalandjatek:combined:proba-szoba'));
  expect(JSON.parse(saved!).version).toBe(2);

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
  await expect(page.getByTestId('minimap').locator('[data-status="current"]')).toHaveCount(1);

  await list(page).getByRole('button', { name: 'Széf' }).click();
  const safe = panel(page, 'Széf');
  await safe.getByLabel('Négyjegyű kód?').fill('0000');
  await safe.getByRole('button', { name: 'Megad' }).click();
  await expect(page.getByTestId('clock')).toHaveText('23:13');
  await panel(page, 'Széf').getByLabel('Négyjegyű kód?').fill('1927');
  await panel(page, 'Széf').getByRole('button', { name: 'Megad' }).click();
  await expect(items.getByRole('button', { name: 'Kijárati kulcs' })).toBeVisible();

  await list(page).getByRole('button', { name: 'Vissza' }).click();
  await list(page).getByRole('button', { name: 'Bejárati ajtó' }).click();
  await panel(page, 'Bejárati ajtó')
    .getByRole('button', { name: /Használ: Kijárati kulcs/ })
    .click();
  for (let i = 0; i < 30; i++) {
    if (await page.getByTestId('ending-id').isVisible()) break;
    await panel(page, 'Bejárati ajtó').getByRole('button', { name: 'Megmozdít' }).click();
  }
  await expect(page.getByTestId('ending-id')).toHaveText(/szabadulas|idovege/);
});

test('az éjféli határidő idovege befejezést ad', async ({ page }) => {
  await openRoom(page);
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

test('a fejezetes könyvnek főmenüje, két kézi mentési helye és folytatás-listája van', async ({
  page,
}) => {
  await openRoom(page);
  await expect(page.getByText(/Haladás · 2 \/ 3 fejezet/)).toBeVisible();
  await act(page, 'Fogas', 'Felvesz');
  await page.getByRole('button', { name: 'Mentés 1' }).click();
  await act(page, 'Fali óra', 'Felvesz');
  await page.getByRole('button', { name: 'Főmenü' }).click();

  const resume = page.getByRole('region', { name: 'Folytatás' });
  await expect(resume.getByRole('button', { name: /Betöltés 1/ })).toBeVisible();
  await resume.getByRole('button', { name: /Betöltés 1/ }).click();
  const items = page.getByRole('region', { name: 'Tárgyaim' });
  await expect(items.getByRole('button', { name: 'Zseblámpa', exact: true })).toBeVisible();
  await expect(items.getByRole('button', { name: 'Elem', exact: true })).toHaveCount(0);
});

test('a felfedezős könyv típuscímkét kap a polcon, a csak story könyv nem', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kalandjatek:dev-books', '1'));
  await openKalandpolc(page);
  await expect(page.getByTestId('book-type')).toHaveCount(5);
  await expect(page.getByTestId('book-type')).toHaveText([
    'Felfedezős kaland',
    'Nyomozás',
    'Időhurok',
    'Időhurok',
    'Nyomozás',
  ]);
});

test('fekvő telefonon a kép és a kijáratok görgetés nélkül látszanak (két oszlop)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openRoom(page);
  const stage = await page.locator('.explore-stage').boundingBox();
  const side = await list(page).boundingBox();
  expect(stage).not.toBeNull();
  expect(side).not.toBeNull();
  expect(stage!.y + stage!.height).toBeLessThanOrEqual(390);
  expect(side!.x).toBeGreaterThan(stage!.x + stage!.width - 1);
  expect(side!.y).toBeLessThan(390);
});

test('fekvő tableten a kép és a lista egymás mellett van', async ({ page }) => {
  await page.setViewportSize({ width: 1194, height: 834 });
  await openRoom(page);
  const stage = await page.locator('.explore-stage').boundingBox();
  const side = await list(page).boundingBox();
  expect(side!.x).toBeGreaterThan(stage!.x + stage!.width - 1);
});
