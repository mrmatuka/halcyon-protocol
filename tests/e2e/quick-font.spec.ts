import { gameMenu } from './openKalandpolc';
import { expect, test } from '@playwright/test';
import { continueLegacyRun } from './legacySave';

test('a Napló fejlécében az A+ és A− átállítja a betűméretet', async ({ page }) => {
  await continueLegacyRun(page, 'vass_dora', 'e2e-font');
  const platform = page.locator('.comic-platform');
  await expect(platform).toHaveAttribute('data-reading-size', 'default');
  await gameMenu(page, 'Napló megnyitása');
  await page.getByRole('button', { name: 'Nagyobb betű' }).click();
  await expect(platform).toHaveAttribute('data-reading-size', 'large');
  await page.getByRole('button', { name: 'Nagyobb betű' }).click();
  await expect(platform).toHaveAttribute('data-reading-size', 'largest');
  await expect(page.getByRole('button', { name: 'Nagyobb betű' })).toBeDisabled();
  await page.getByRole('button', { name: 'Kisebb betű' }).click();
  await expect(platform).toHaveAttribute('data-reading-size', 'large');
});
