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

/** A jelenet alatti, alapból összecsukott „Mit látok itt?” lista kinyitása; a lista régiót adja vissza. */
export async function openList(page: Page) {
  const details = page.locator('details.explore-list-details');
  if (!(await details.evaluate((d) => (d as HTMLDetailsElement).open)))
    await details.locator('> summary').click();
  return page.getByRole('region', { name: 'Mit látok itt?' });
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

/**
 * Koppintás a lista nézetben (tárgy vagy kijárat), utána a lista újra összecsukódik, hogy a képen lévő
 * kijárat-címkék egyértelműek maradjanak.
 */
export async function tapInList(page: Page, name: string | RegExp) {
  const list = await openList(page);
  await list.getByRole('button', { name, exact: typeof name === 'string' }).click();
  const details = page.locator('details.explore-list-details');
  if ((await details.count()) && (await details.evaluate((d) => (d as HTMLDetailsElement).open)))
    await details.locator('> summary').click();
}
