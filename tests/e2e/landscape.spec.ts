import { expect, test } from '@playwright/test';
import { openKalandpolc } from './openKalandpolc';

test('fekvő telefonon az alsó sáv bal oldali sávvá válik és nem lóg ki a tartalom', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openKalandpolc(page);
  const nav = page.getByRole('navigation').first();
  const box = await nav.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeLessThanOrEqual(1);
  expect(box!.width).toBeLessThan(100);
  expect(box!.height).toBeGreaterThan(300);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
