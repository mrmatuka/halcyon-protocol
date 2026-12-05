import { expect, test, type Page } from '@playwright/test';
import {
  dial,
  openKalandpolc,
  openMenu,
  openSheet,
  openShelfBook,
  tapInList,
  startNewGame,
  gameMenu,
} from './openKalandpolc';

const panel = (page: Page, name: string) => page.getByRole('region', { name });

async function openRoom(page: Page) {
  await page.addInitScript(() => localStorage.setItem('kalandjatek:dev-books', '1'));
  await openKalandpolc(page);
  await page.evaluate(() => localStorage.removeItem('kalandjatek:combined:proba-szoba'));
  await openShelfBook(page, 'Próbaszoba');
  await startNewGame(page, /Próba Hős/);
  await page.getByRole('button', { name: 'Beljebb lépsz' }).click();
  await page.getByRole('button', { name: 'A dolgozószobába mész' }).click();
  await expect(page.getByRole('heading', { name: 'Dolgozószoba' })).toBeVisible();
}

async function act(page: Page, object: string, verb: string | RegExp) {
  await tapInList(page, object);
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
  await tapInList(page, 'Fiók');
  await panel(page, 'Fiók')
    .getByRole('button', { name: /Használ: Rézkulcs/ })
    .click();
  await tapInList(page, 'Fiók');
  await panel(page, 'Fiók').getByRole('button', { name: 'Felvesz' }).click();
  await act(page, 'Tábla', 'Megvizsgál');
  await act(page, 'Könyvespolc', 'Megmozdít');
  await tapInList(page, 'Titkos ajtó');
  await expect(page.getByRole('heading', { name: 'Kamra' })).toBeVisible();
  await openSheet(page, 'Térkép');
  await expect(
    page.getByTestId('minimap').locator('.scene-map__node[data-status="current"]'),
  ).toHaveCount(1);

  await tapInList(page, 'Széf');
  await dial(page, '0000');
  await expect(page.getByTestId('clock')).toHaveText('23:13');
  await dial(page, '1927');
  await expect(items.getByRole('button', { name: 'Kijárati kulcs' })).toBeVisible();

  await tapInList(page, 'Vissza');
  await tapInList(page, 'Bejárati ajtó');
  await panel(page, 'Bejárati ajtó')
    .getByRole('button', { name: /Használ: Kijárati kulcs/ })
    .click();
  for (let i = 0; i < 30; i++) {
    if (await page.getByTestId('ending-id').isVisible()) break;
    await tapInList(page, 'Bejárati ajtó');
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
  await tapInList(page, 'Titkos ajtó');
  await tapInList(page, 'Széf');
  for (let i = 0; i < 20; i++) {
    if (await page.getByTestId('ending-id').isVisible()) break;
    await dial(page, '0000');
  }
  await expect(page.getByTestId('ending-id')).toHaveText('idovege');
});

test('a fejezetes könyv ugyanazt a Mentések ablakot és főmenüt kapja, mint a klasszikus', async ({
  page,
}) => {
  await openRoom(page);
  await openMenu(page);
  await expect(page.getByText(/Haladás · 2 \/ 3 fejezet/)).toBeVisible();
  // Koppintás a menün kívül: becsukódik.
  await page.getByRole('heading', { name: 'Dolgozószoba' }).click();
  await expect(page.locator('.game-menu__panel')).toBeHidden();
  await act(page, 'Fogas', 'Felvesz');
  // Menü → Mentések: egy automatikus és három kézi hely, mint a klasszikus könyveknél.
  await gameMenu(page, 'Mentések');
  const dialog = page.getByRole('dialog', { name: 'Mentések' });
  await expect(dialog.getByText('3. mentés')).toBeVisible();
  await dialog.getByRole('button', { name: /Mentés: 1\. mentés/ }).click();
  await expect(dialog.getByText(/Mentve: 1\. mentés/)).toBeVisible();
  await expect(dialog).toContainText('Próba Hős');
  await dialog.getByRole('button', { name: 'Bezárás' }).click();
  await act(page, 'Fali óra', 'Felvesz');
  await gameMenu(page, 'Főmenü');

  // A Főmenü ugyanaz a könyv-adatlap, mint a klasszikus könyveknél: Folytatás, Új játék, Betöltés.
  await expect(page.getByRole('button', { name: /^Folytatás –/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Új játék', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Betöltés', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Mentések' })
    .getByRole('button', { name: /Betöltés: 1\. mentés/ })
    .click();
  const items = page.getByRole('region', { name: 'Tárgyaim' });
  await expect(items.getByRole('button', { name: 'Zseblámpa', exact: true })).toBeVisible();
  await expect(items.getByRole('button', { name: 'Elem', exact: true })).toHaveCount(0);
});

test('a felfedezős könyv típuscímkét kap a polcon, a csak story könyv nem', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kalandjatek:dev-books', '1'));
  await openKalandpolc(page);
  await expect(page.getByTestId('book-type')).toHaveCount(6);
  await expect(page.getByTestId('book-type')).toHaveText([
    'Felfedezős kaland',
    'Nyomozás',
    'Időhurok',
    'Időhurok',
    'Felfedezős kaland',
    'Nyomozás',
  ]);
});

test('fekvő telefonon a kép és a kijáratok görgetés nélkül látszanak (két oszlop)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openRoom(page);
  const stage = await page.locator('.explore-stage').boundingBox();
  const side = await page.getByRole('region', { name: 'Tárgyaim' }).boundingBox();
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
  const side = await page.getByRole('region', { name: 'Tárgyaim' }).boundingBox();
  expect(side!.x).toBeGreaterThan(stage!.x + stage!.width - 1);
});
