import { expect, test } from '@playwright/test';
import { openKalandpolc, openShelfBook, navTo } from './openKalandpolc';

test('a böngésző Vissza gombja a könyv adatlapjáról a polcra lép, nem hagyja el az appot', async ({
  page,
}) => {
  await openKalandpolc(page);
  await openShelfBook(page, 'A ködlámpás őre');
  await expect(page.getByRole('button', { name: 'Új játék' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Új játék' })).toBeHidden();
  await expect(page.getByRole('navigation')).toBeVisible();
});

test('az alkalmazáson belüli Vissza után a böngésző előzménye is rendben marad', async ({
  page,
}) => {
  await openKalandpolc(page);
  await navTo(page, 'Beállítások');
  await expect(page.getByRole('heading', { name: 'Beállítások' }).first()).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Beállítások' })).toBeHidden();
  await expect(page.getByRole('navigation')).toBeVisible();
});
