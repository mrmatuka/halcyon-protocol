import { expect, test } from '@playwright/test';
import { continueLegacyRun } from './legacySave';

test('görgetéskor a játéksáv alul, a haladássáv felül marad, nem fedik egymást', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await continueLegacyRun(page, 'vass_dora', 'e2e-sticky');
  await page.evaluate(() => window.scrollTo(0, 400));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const header = await page.locator('.game-toolbar').boundingBox();
  const progress = await page.locator('.reading-column > .adventure-progress').boundingBox();
  expect(header).not.toBeNull();
  // Álló telefonon a játéksáv (vissza, cím, Menü) a képernyő alján, a hüvelykujj alatt van.
  expect(Math.abs(header!.y + header!.height - 500)).toBeLessThanOrEqual(1);
  if (progress) {
    expect(progress.y).toBeGreaterThanOrEqual(-1);
    expect(progress.y).toBeLessThan(8);
    expect(progress.y + progress.height).toBeLessThanOrEqual(header!.y);
  }
});
