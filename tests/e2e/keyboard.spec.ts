import { expect, test } from '@playwright/test';
import { continueLegacyRun } from './legacySave';

test('az 1. billentyű az első választást adja meg', async ({ page }) => {
  await continueLegacyRun(page, 'vass_dora', 'e2e-keys');
  await expect(page.getByRole('heading', { name: 'Leszállás az Ébenholdon' })).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.getByRole('heading', { name: 'Leszállás az Ébenholdon' })).toBeHidden();
});
