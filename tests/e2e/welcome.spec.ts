import { test, expect } from '@playwright/test';

test('az üdvözlő csak első megnyitáskor jelenik meg, és megnyitja a PWA-súgót', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 630 });
  await page.goto('/');
  const welcome = page.getByRole('dialog', { name: 'Üdv a Kalandpolcon!' });
  await expect(welcome).toBeInViewport({ ratio: 1 });
  await expect(welcome.getByText(/PWA-ként/)).toBeVisible();
  await welcome.getByRole('link', { name: 'Telepítési útmutató a Súgóban' }).click();
  await expect(welcome).toHaveCount(0);

  const help = page.getByRole('dialog', { name: 'Súgó' });
  const installation = help
    .locator('details')
    .filter({ hasText: 'Telepítés alkalmazásként (PWA)' });
  await expect(installation).toHaveAttribute('open', '');
  await expect(installation.getByText('Android', { exact: true })).toBeVisible();
  await expect(installation.getByText('iPhone és iPad', { exact: true })).toBeVisible();
  await expect(installation.getByText('Számítógép', { exact: true })).toBeVisible();
  await help.getByRole('button', { name: 'Bezárás', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kalandpolc', exact: true })).toBeVisible();

  await page.reload();
  await expect(welcome).toHaveCount(0);
  await page.getByRole('button', { name: 'Beállítások', exact: true }).click();
  await page.getByLabel('Nyelv').selectOption('en');
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  const englishHelp = page.getByRole('dialog', { name: 'Help' });
  await englishHelp.getByText('Install as a web app (PWA)', { exact: true }).click();
  await expect(englishHelp.getByText('iPhone and iPad', { exact: true })).toBeVisible();
});
