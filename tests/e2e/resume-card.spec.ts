import { expect, test } from '@playwright/test';
import { continueLegacyRun } from './legacySave';

test('a Folytatás kártya a hős nevét, életerejét és a bejárt jeleneteket mutatja', async ({
  page,
}) => {
  await continueLegacyRun(page, 'vass_dora', 'e2e-resume-card');
  await page.reload();
  const hero = page.locator('.comic-resume__hero');
  await expect(hero).toContainText('Életerő');
  await expect(hero).toContainText('1 jelenet');
});

test('a legutóbbi kártya a hős portréját és az utolsó választást mutatja', async ({ page }) => {
  await continueLegacyRun(page, 'vass_dora', 'e2e-resume-preview');
  await page.keyboard.press('1');
  await page.locator('details.game-menu > summary').click();
  await page
    .locator('.game-menu__panel')
    .getByRole('button', { name: /Mentések|Saves/ })
    .click();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('.comic-resume__choice')).toContainText('Legutóbb:');
});
