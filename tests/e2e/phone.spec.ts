import { expect, test, type Page } from '@playwright/test';
import { dockButton, openKalandpolc, openShelfBook, startNewGame } from './openKalandpolc';

// A tulajdonos telefonja (Android-alkalmazás): 360×740 CSS px, 3× sűrűség, érintés.
test.use({
  viewport: { width: 360, height: 740 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
});

async function layout(page: Page) {
  return page.evaluate(() => {
    const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    return {
      player: box('.explore-player--scene'),
      viewport: box('.scene-viewport'),
      dock: box('.scene-dock'),
      nav: box('.platform-nav'),
      bar: box('.game-toolbar'),
      screen: window.innerHeight,
      immersive: document.querySelector('.platform[data-immersive]') !== null,
      navVisible:
        getComputedStyle(document.querySelector('.platform-nav')!).visibility !== 'hidden',
      pageWidth: document.documentElement.scrollWidth,
      pageHeight: document.documentElement.scrollHeight,
    };
  });
}

async function expectPhoneFit(page: Page) {
  const l = await layout(page);
  // Játékmód: az alsó navigáció lecsúszott; alul a hüvelykujjal elérhető játéksáv (vissza, cím,
  // Menü), közvetlenül fölötte ér véget a játék a dokkal.
  expect(l.immersive).toBe(true);
  expect(l.navVisible).toBe(false);
  expect(Math.abs(l.bar.bottom - l.screen)).toBeLessThanOrEqual(1);
  expect(l.bar.height).toBeGreaterThanOrEqual(48);
  expect(Math.abs(l.player.bottom - l.bar.top)).toBeLessThanOrEqual(2);
  expect(l.dock.bottom).toBeLessThanOrEqual(l.bar.top + 1);
  // A jelenet a képernyő nagyobbik része, teljes szélességben, oldalra nem lóg ki semmi.
  expect(l.viewport.height).toBeGreaterThan(300);
  expect(l.viewport.width).toBeGreaterThanOrEqual(359);
  expect(l.dock.width).toBeGreaterThanOrEqual(359);
  expect(l.pageWidth).toBeLessThanOrEqual(360);
  // A lap nem görgethető el (különben egy koppintás után felcsúszna a fejléc).
  expect(l.pageHeight).toBeLessThanOrEqual(741);
}

test('telefon: A tizenharmadik szoba kitölti a képernyőt, a kép oldalra húzható', async ({
  page,
}) => {
  await openKalandpolc(page);
  await page.evaluate(() => localStorage.removeItem('kalandjatek:combined:tizenharmadik-szoba'));
  await openShelfBook(page, 'A tizenharmadik szoba');
  await startNewGame(page, /A vendég/);
  await page.getByRole('button', { name: 'Felállsz, és körülnézel' }).click();
  await expect(page.getByRole('heading', { name: 'Előcsarnok' })).toBeVisible();
  await expectPhoneFit(page);
  // A kép szélesebb a képernyőnél: középről indul, mindkét irányba húzható.
  await expect(page.locator('.scene-viewport')).toHaveAttribute('data-pan', 'both');
  // A tárgy lapja a dokk fölött nyílik, a jelenet mérete közben nem változik.
  const before = (await layout(page)).viewport.height;
  await page.locator('.explore-stage').getByRole('button', { name: 'Perzsaszőnyeg' }).click();
  await expect(page.getByRole('region', { name: 'Perzsaszőnyeg' })).toBeVisible();
  expect((await layout(page)).viewport.height).toBe(before);
});

test('telefon: Feketevíz – szereplők a képen, térkép a dokkból', async ({ page }) => {
  await openKalandpolc(page);
  await page.evaluate(() => localStorage.removeItem('kalandjatek:combined:feketeviz'));
  await openShelfBook(page, 'Feketevíz');
  await startNewGame(page, /Rozs Dániel/);
  await page.getByRole('button', { name: 'Leszállsz a vonatról' }).click();
  await expect(page.getByRole('heading', { name: 'Állomás és távírda' })).toBeVisible();
  await expectPhoneFit(page);
  await dockButton(page, 'Térkép').click();
  await page.getByRole('list', { name: 'Helyek' }).getByRole('button', { name: 'Főtér' }).click();
  await page.getByRole('button', { name: 'Odamegyek' }).click();
  await expect(page.getByRole('heading', { name: 'Főtér' })).toBeVisible();
  await expectPhoneFit(page);
});
