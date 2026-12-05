import type { Page } from '@playwright/test';

export async function openKalandpolc(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Irány a Kalandpolc', exact: true }).click();
}

/**
 * Játékmódból (nyitott könyv, rejtett alsó sáv) vissza a polcra – ahogy a játékos tenné: a játék
 * Menüjéből, a hősválasztóról vagy a könyv adatlapjáról.
 */
export async function leaveGame(page: Page) {
  // Egy épp megnyitott könyv betöltése még folyhat (data-busy); megvárjuk, különben a
  // játékmód csak a kilépés-ellenőrzés után kapcsolna be.
  await page
    .locator('.platform[data-busy]')
    .waitFor({ state: 'detached', timeout: 10000 })
    .catch(() => undefined);
  for (let i = 0; i < 4; i++) {
    if ((await page.locator('.platform[data-immersive]').count()) === 0) return;
    const shelf =
      /^(Vissza a Kalandpolcra|Back to Adventure Shelf|Vissza a polcra|Back to the shelf)$/;
    const direct = page.getByRole('button', { name: shelf });
    const menu = page.locator('details.game-menu > summary');
    if (await direct.first().isVisible()) await direct.first().click();
    else if (await menu.isVisible()) {
      await openMenu(page);
      await page.locator('.game-menu__panel').getByRole('button', { name: shelf }).click();
    } else
      await page
        .getByRole('button', { name: /^(Vissza|Back)$/ })
        .first()
        .click();
    // A játékmód jelzése nem mindig tűnik el azonnal; megvárjuk, hogy a következő kör ne
    // egy már eltűnt gombra várjon.
    await page
      .locator('.platform[data-immersive]')
      .waitFor({ state: 'detached', timeout: 800 })
      .catch(() => undefined);
  }
}

/** Az alsó sáv egy pontja (Kalandpolc, Folytatás, Beállítások); könyvből előbb kilép a polcra. */
export async function navTo(page: Page, name: string) {
  const menu = page.locator('details.game-menu > summary');
  if (/^(Beállítások|Settings)$/.test(name) && (await menu.isVisible())) {
    // Játék közben a Beállítások a játék Menüjéből nyílik; bezárva visszatér a játékhoz.
    await openMenu(page);
    await page.locator('.game-menu__panel').getByRole('button', { name, exact: true }).click();
    return;
  }
  await leaveGame(page);
  await page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
}

export async function openShelfBook(page: Page, title: string, english = false) {
  await leaveGame(page);
  await page
    .getByRole('navigation')
    .getByRole('button', {
      name: english ? 'Adventure Shelf' : 'Kalandpolc',
      exact: true,
    })
    .click();
  await page
    .getByRole('article')
    .filter({
      has: page.getByRole('heading', { name: title, exact: true }),
    })
    .getByRole('button', { name: english ? 'Open adventure' : 'Kaland megnyitása' })
    .click();
}

export async function openCharacterCreator(page: Page, english = false) {
  await leaveGame(page);
  await page
    .getByRole('button', { name: english ? 'Settings' : 'Beállítások', exact: true })
    .click();
  await page
    .getByRole('button', { name: english ? 'Characters' : 'Karakterek', exact: true })
    .click();
  await page
    .getByRole('button', { name: english ? 'New character' : 'Új karakter', exact: true })
    .click();
}

/** A jelenet „Mit látok itt?” listája: a dokk Lista gombjával nyíló alsó lapon. */
export async function openList(page: Page) {
  const list = page.getByRole('region', { name: 'Mit látok itt?' });
  if (!(await list.isVisible())) await dockButton(page, 'Lista').click();
  return list;
}

/** A dokk (a jelenet alatti eszközsor) egy gombja, pl. Térkép, Itt van, Várakozás, Napló, Lista. */
export function dockButton(page: Page, name: string) {
  return page
    .getByRole('navigation', { name: 'Eszközök' })
    .getByRole('button', { name: new RegExp(`^${name}`) });
}

/** A dokk egy alsó lapjának kinyitása (ha még nincs nyitva); a lap régióját adja vissza. */
export async function openSheet(page: Page, name: string) {
  const sheet = page.getByRole('region', { name, exact: true });
  if (!(await sheet.isVisible())) await dockButton(page, name).click();
  return sheet;
}

/** A fejléc Menü gombja (Mentés, Főmenü, Újrakezdés, Haladás) kinyitása. */
export async function openMenu(page: Page) {
  const details = page.locator('details.game-menu');
  if (!(await details.evaluate((d) => (d as HTMLDetailsElement).open)))
    await details.locator('> summary').click();
}

/** Számzár beállítása tárcsánként, majd kipróbálás. */
export async function dial(page: Page, code: string) {
  for (const [i, d] of [...code].entries())
    await page.getByRole('textbox', { name: `${i + 1}. számjegy` }).fill(d);
  await page.getByRole('button', { name: 'Kipróbálom' }).click();
}

/** Koppintás a lista nézetben (tárgy vagy kijárat); a lap ezután magától vált (tárgy) vagy bezárul (kijárat). */
export async function tapInList(page: Page, name: string | RegExp) {
  const list = await openList(page);
  await list.getByRole('button', { name, exact: typeof name === 'string' }).click();
}

/**
 * Új játék indítása a könyv adatlapjáról, ugyanúgy minden könyvtípusnál:
 * Új játék → hős kiválasztása a „Kaland előkészítése” képernyőn → Kaland indítása.
 */
export async function startNewGame(page: Page, hero: RegExp) {
  await page.getByRole('button', { name: 'Új játék', exact: true }).click();
  await page
    .getByRole('group', { name: 'Karakterválasztás' })
    .getByRole('button', { name: hero })
    .click();
  await page.getByRole('button', { name: /^Kaland indítása/ }).click();
}

/** Menüpont a játék felső sávjának Menüjéből (minden könyvtípusnál ugyanott): pl. Mentések, Napló. */
export async function gameMenu(page: Page, item: string) {
  await openMenu(page);
  await page.locator('.game-menu__panel').getByRole('button', { name: item, exact: true }).click();
}
