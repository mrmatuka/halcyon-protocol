import { expect, test, type Page } from '@playwright/test';
import { openKalandpolc } from './openKalandpolc';

async function openBook(page: Page, name: string) {
  await openKalandpolc(page);
  await page.getByRole('button', { name: 'Kalandpolc', exact: true }).click();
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
  await page.getByRole('button', { name: 'Napló megnyitása' }).click();
  await page.getByRole('button', { name: 'Jegyzetek' }).click();
  await page.getByText('Döntések története', { exact: true }).click();
  await expect(page.getByText(/Felfutsz a toronyba.*A hideg lámpa/)).toBeVisible();
  await page.getByRole('button', { name: 'Új ág innen' }).click();
  await expect(page.getByRole('heading', { name: 'A part', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Mentések', exact: true }).click();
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

test('a szerkesztő a kijelölt jelenetet külön próbamenetben nyitja meg', async ({ page }) => {
  await openKalandpolc(page);
  await page.getByRole('button', { name: 'Beállítások', exact: true }).click();
  await page.getByRole('button', { name: 'Történetszerkesztő', exact: true }).click();
  await page
    .getByRole('article')
    .filter({ hasText: 'Örökölt éjszaka' })
    .getByRole('button', { name: 'Szerkesztés' })
    .click();
  await page.getByRole('searchbox', { name: 'Jelenetek keresése' }).fill('j01_a');
  await page.getByRole('button', { name: 'A kagyló j01_a', exact: true }).click();
  await page.getByRole('button', { name: 'Próbajáték innen' }).click();
  await page.getByRole('button', { name: 'Próbajáték indítása' }).click();
  await expect(page.getByRole('heading', { name: 'A kagyló', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Próbajáték bezárása' }).click();
  await expect(page.getByRole('searchbox', { name: 'Jelenetek keresése' })).toHaveValue('j01_a');
  await page.getByRole('button', { name: 'Folytatás', exact: true }).click();
  await expect(page.getByText('Nincs folyamatban lévő kalandod.')).toBeVisible();
});

test('a játékosmentés fájlban átvihető egy tiszta böngészőprofilba', async ({
  page,
  browser,
  baseURL,
}) => {
  await openBook(page, 'A ködlámpás őre');
  await page.getByRole('button', { name: /Felfutsz a toronyba/ }).click();
  await page.getByRole('button', { name: 'Beállítások', exact: true }).click();
  await page.getByText('Játékosmentés exportálása és importálása', { exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Játékosmentés letöltése' }).click(),
  ]);
  const context = await browser.newContext({ baseURL });
  try {
    const imported = await context.newPage();
    await openKalandpolc(imported);
    await imported.getByRole('button', { name: 'Beállítások', exact: true }).click();
    await imported.getByText('Játékosmentés exportálása és importálása', { exact: true }).click();
    await imported.getByLabel('Mentésfájl megnyitása').setInputFiles(await download.path());
    await expect(imported.getByText(/lantern-keeper.*Mira.*A hideg lámpa/)).toBeVisible();
    await imported.getByRole('button', { name: 'Játékosmentés importálása' }).click();
    await expect(imported.getByText('A játékosadatok importálva.')).toBeVisible();
    await imported
      .getByRole('navigation')
      .getByRole('button', { name: 'Folytatás', exact: true })
      .click();
    await imported
      .getByRole('button', { name: 'Folytatás – A ködlámpás őre', exact: true })
      .click();
    await expect(
      imported.getByRole('heading', { name: 'A hideg lámpa', exact: true }),
    ).toBeVisible();
    await expect(imported.getByText('Eddig történt', { exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});
