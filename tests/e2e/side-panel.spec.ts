import { expect, test } from '@playwright/test';
import { continueLegacyRun } from './legacySave';

test('fekvő táblagépen a jelenet mellett látszik a karakterlap', async ({ page }) => {
  await page.setViewportSize({ width: 1194, height: 834 });
  await continueLegacyRun(page, 'vass_dora', 'e2e-side');
  const side = page.getByTestId('side-panel');
  await expect(side).toBeVisible();
  await expect(side.getByRole('heading', { name: 'Karakterlap' })).toBeVisible();
  await expect(page.getByTestId('game-hud')).toBeHidden();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('telefonon nincs oldalsáv, az állapotsor látszik', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await continueLegacyRun(page, 'vass_dora', 'e2e-side-phone');
  await expect(page.getByTestId('side-panel')).toHaveCount(0);
  await expect(page.getByTestId('game-hud')).toBeVisible();
});
