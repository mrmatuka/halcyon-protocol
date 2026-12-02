import { expect, test } from '@playwright/test';
import { continueLegacyRun } from './legacySave';

test('a Folytatás kártya a hős nevét, életerejét és a bejárt jeleneteket mutatja', async ({ page }) => {
  await continueLegacyRun(page, 'vass_dora', 'e2e-resume-card');
  await page.reload();
  const hero = page.locator('.comic-resume__hero');
  await expect(hero).toContainText('Életerő');
  await expect(hero).toContainText('1 jelenet');
});
