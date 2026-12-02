import { expect, test } from '@playwright/test';
import { openKalandpolc } from './openKalandpolc';

test('az új, még nem játszott könyv borítóján Új címke látszik', async ({ page }) => {
  await openKalandpolc(page);
  await expect(page.locator('.book-cover__tag').first()).toHaveText('Új');
});
