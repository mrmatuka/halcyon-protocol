import { expect, test } from '@playwright/test';

// The native shell dispatches this event when the Android back button is pressed.
const androidBack = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    window.dispatchEvent(new Event('kalandpolc:android-back'));
  });

test('az Android vissza gomb a legfelső réteget zárja: Mentések ablak, jelenet, könyv, polc', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Irány a Kalandpolc', exact: true }).click();
  await page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Csendes Jel', exact: true }) })
    .getByRole('button', { name: 'Kaland megnyitása' })
    .click();
  await page.getByRole('button', { name: 'Új játék', exact: true }).click();
  await page.getByRole('button', { name: /^Kaland indítása/ }).click();
  await expect(page.locator('#scene-heading')).toBeVisible();

  const saveDialog = page.getByRole('dialog', { name: 'Mentések' });
  await page.locator('details.game-menu > summary').click();
  await page
    .locator('.game-menu__panel')
    .getByRole('button', { name: 'Mentések', exact: true })
    .click();
  await expect(saveDialog).toBeVisible();

  // First back closes only the save dialog; the game stays open behind it.
  await androidBack(page);
  await expect(saveDialog).toBeHidden();
  await expect(page.locator('#scene-heading')).toBeVisible();

  // Next back leaves the scene for the book page, then the shelf.
  await androidBack(page);
  await expect(page.locator('#scene-heading')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Új játék', exact: true })).toBeVisible();
  await androidBack(page);
  await expect(page.getByRole('heading', { name: 'Kalandpolc', exact: true })).toBeVisible();
});

test('az Android vissza gomb a mentés törlésének megerősítését is külön lépésként zárja', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Irány a Kalandpolc', exact: true }).click();
  await page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Csendes Jel', exact: true }) })
    .getByRole('button', { name: 'Kaland megnyitása' })
    .click();
  await page.getByRole('button', { name: 'Új játék', exact: true }).click();
  await page.getByRole('button', { name: /^Kaland indítása/ }).click();
  await page.locator('details.game-menu > summary').click();
  await page
    .locator('.game-menu__panel')
    .getByRole('button', { name: 'Mentések', exact: true })
    .click();

  const saveDialog = page.getByRole('dialog', { name: 'Mentések' });
  await saveDialog.getByRole('button', { name: /Mentés: 1\. mentés/ }).click();
  await saveDialog.getByRole('button', { name: /Törlés: 1\. mentés/ }).click();
  await expect(saveDialog.getByText('Biztosan törlöd ezt a mentést?')).toBeVisible();

  await androidBack(page);
  await expect(saveDialog.getByText('Biztosan törlöd ezt a mentést?')).toBeHidden();
  await expect(saveDialog).toBeVisible();
  await expect(page.locator('#scene-heading')).toBeVisible();
  await androidBack(page);
  await expect(saveDialog).toBeHidden();
  await expect(page.locator('#scene-heading')).toBeVisible();
});
