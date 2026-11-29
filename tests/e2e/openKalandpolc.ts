import type { Page } from '@playwright/test';

export async function openKalandpolc(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Irány a Kalandpolc', exact: true }).click();
}
