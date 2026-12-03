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
