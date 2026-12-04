import type { Page } from '@playwright/test';

export async function openKalandpolc(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Irány a Kalandpolc', exact: true }).click();
}

export async function openShelfBook(page: Page, title: string, english = false) {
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
  const details = page.locator('details.combined-menu');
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
