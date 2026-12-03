import { expect, test } from '@playwright/test';
import { openKalandpolc } from './openKalandpolc';

for (const [width, height] of [
  [834, 1194],
  [1194, 834],
] as const) {
  test(`tablet ${width}×${height}: nincs vízszintes túlcsordulás`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openKalandpolc(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.getByRole('navigation').first()).toBeVisible();
  });
}
