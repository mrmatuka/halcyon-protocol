import { expect, test } from '@playwright/test';
import { continueLegacyRun } from './legacySave';

test('görgetéskor az olvasó fejléce és a haladássáv felül marad, nem fedik egymást', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await continueLegacyRun(page, 'vass_dora', 'e2e-sticky');
  await page.evaluate(() => window.scrollTo(0, 400));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const header = await page.locator('.comic-reader-header').boundingBox();
  const progress = await page.locator('.reading-column > .adventure-progress').boundingBox();
  expect(header).not.toBeNull();
  expect(header!.y).toBeLessThanOrEqual(1);
  if (progress) expect(progress.y).toBeGreaterThanOrEqual(header!.y + header!.height - 2);
});
