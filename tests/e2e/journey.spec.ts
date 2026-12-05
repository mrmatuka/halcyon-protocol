import { expect, test, type Page } from '@playwright/test';
import { openKalandpolc, gameMenu, navTo } from './openKalandpolc';

async function openBook(page: Page, name: string) {
  await openKalandpolc(page);
  await navTo(page, 'Kalandpolc');
  await page
    .getByRole('article')
    .filter({ hasText: name })
    .getByRole('button', { name: 'Kaland megnyitása' })
    .click();
  await page.getByRole('button', { name: 'Új játék', exact: true }).click();
  await page.getByRole('button', { name: /^Kaland indítása/ }).click();
}

test('a döntés új ága megőrzi az eredeti menetet', async ({ page }) => {
  await openBook(page, 'A ködlámpás őre');
  await page.getByRole('button', { name: /Felfutsz a toronyba/ }).click();
  await expect(page.getByRole('heading', { name: 'A hideg lámpa', exact: true })).toBeVisible();
  await gameMenu(page, 'Napló megnyitása');
  await page.getByRole('button', { name: 'Jegyzetek' }).click();
  await page.getByText('Döntések története', { exact: true }).click();
  await expect(page.getByText(/Felfutsz a toronyba.*A hideg lámpa/)).toBeVisible();
  await page.getByRole('button', { name: 'Új ág innen' }).click();
  await expect(page.getByRole('heading', { name: 'A part', exact: true })).toBeVisible();
  await gameMenu(page, 'Mentések');
  await expect(page.getByRole('dialog')).toContainText('A hideg lámpa');
});

test('a helyszíntérkép csak a bejárt űrállomásrészeket mutatja', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await openBook(page, 'Csendes Jel');
  await page.getByRole('button', { name: 'Térkép', exact: true }).click();
  await page.getByRole('button', { name: 'Helyszíntérkép' }).click();
  const map = page.getByRole('region', { name: 'Felfedezett helyszínek' });
  await expect(map.getByRole('listitem')).toHaveCount(1);
  await expect(map.getByRole('listitem')).toContainText('Leszállóhely');
  await expect(map.getByText('Főzsilip')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
