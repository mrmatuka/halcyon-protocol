import { expect, test } from '@playwright/test';
import { openKalandpolc, openShelfBook } from './openKalandpolc';

test('hősválasztáskor a nem kiválasztott hős egy sorban mutatja az erősségeit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openKalandpolc(page);
  await openShelfBook(page, 'Csendes Jel');
  await page.getByRole('button', { name: 'Új játék', exact: true }).click();
  const cards = page.locator('.hero-card');
  await expect(cards.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(cards.first().locator('.hero-stat').first()).toBeVisible();
  const other = cards.nth(1);
  await expect(other.locator('.hero-card__top')).toContainText('Erősségei:');
  await other.click();
  await expect(other.locator('.hero-stat').first()).toBeVisible();
  await expect(cards.first().locator('.hero-card__top')).toContainText('Erősségei:');
});
