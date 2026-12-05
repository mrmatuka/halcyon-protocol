import { expect, test } from '@playwright/test';
import { navTo, openKalandpolc } from './openKalandpolc';

test('közös arculatnál a főmenü is a választott palettát kapja', async ({ page }) => {
  await openKalandpolc(page);
  const nav = page.getByRole('navigation', { name: 'Fő navigáció' });
  const navBackground = () => nav.evaluate((el) => getComputedStyle(el).backgroundColor);
  const own = await navBackground();
  await navTo(page, 'Beállítások');
  await page.getByLabel('Könyvek arculata').selectOption({ label: 'Közös: Pergamen (világos)' });
  await expect(page.locator('.platform[data-shared-palette]')).toHaveCount(1);
  await expect.poll(navBackground).not.toBe(own);
  // Világos paletta: a Beállítások oldal is világos alapon sötét szöveget mutat.
  const heading = page.getByRole('heading', { name: 'Beállítások', level: 1 });
  const [r, g, b] = (await heading.evaluate((el) => getComputedStyle(el).color))
    .match(/\d+/g)!
    .map(Number);
  expect(r + g + b).toBeLessThan(200);
  await page.getByLabel('Könyvek arculata').selectOption({ index: 0 });
  await expect(page.locator('.platform[data-shared-palette]')).toHaveCount(0);
  await expect.poll(navBackground).toBe(own);
});
