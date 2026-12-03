import { test, expect } from '@playwright/test';
import { openKalandpolc } from './openKalandpolc';

test('az alkalmazás betölt és megjeleníti a címet', async ({ page }) => {
  await openKalandpolc(page);
  await expect(page.getByRole('heading', { name: 'Kalandpolc' })).toBeVisible();
});

test('az automatikus indítás csak a folyamatban lévő könyveket mutatja, a legfrissebbel elöl', async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 530 });
  await openKalandpolc(page);
  const nav = page.getByRole('navigation', { name: 'Fő navigáció' });
  await expect(nav.getByRole('button')).toHaveText(['Kalandpolc', 'Folytatás', 'Beállítások']);
  await expect(nav.getByRole('button', { name: 'Kalandpolc' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  const shelfHeading = page.getByRole('heading', { name: 'Kalandpolc', exact: true });
  await expect(shelfHeading).toBeVisible();
  const shelfY = (await shelfHeading.boundingBox())!.y;
  await page.evaluate(() => window.scrollTo(0, 250));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect.poll(async () => (await shelfHeading.boundingBox())?.y).toBe(shelfY);
  await page.evaluate(() => window.scrollTo(0, 0));

  const start = async (title: string) => {
    const book = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: title, exact: true }) });
    await book.getByRole('button', { name: 'Kaland megnyitása' }).click();
    await expect(
      page.getByRole('main').getByRole('button', { name: 'Folytatás', exact: true }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Új játék', exact: true }).click();
    await page.getByRole('button', { name: 'Kaland indítása' }).click();
    await expect(page.locator('#scene-heading')).toBeVisible();
  };

  await start('Csendes Jel');
  await page.reload();
  const covers = page.getByRole('main').getByRole('article');
  await expect(covers.getByRole('heading')).toHaveText(['Csendes Jel']);
  const single = await covers.first().boundingBox();
  await expect(covers.getByRole('button', { name: 'Folytatás – Csendes Jel' })).toBeInViewport();

  await nav.getByRole('button', { name: 'Kalandpolc' }).click();
  await start('A ködlámpás őre');
  await page.reload();
  await expect(covers.getByRole('heading')).toHaveText(['A ködlámpás őre', 'Csendes Jel']);
  const first = await covers.first().boundingBox();
  const second = await covers.last().boundingBox();
  expect(first?.height).toBe(second?.height);
  expect(first!.height).toBeLessThan(single!.height);
  await expect(covers.last().getByRole('button')).toBeInViewport();
  await expect(covers.first().getByRole('button')).toBeInViewport();
  const resumeHeading = page.getByRole('heading', { name: 'Folytatás', exact: true });
  const initialHeading = (await resumeHeading.boundingBox())!;
  await page.evaluate(() => window.scrollTo(0, 250));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect.poll(async () => (await resumeHeading.boundingBox())?.y).toBe(initialHeading.y);
  await covers.last().getByRole('button', { name: 'Folytatás – Csendes Jel' }).click();
  await expect(page.locator('#scene-heading')).toHaveText('Leszállás az Ébenholdon');

  await page.getByRole('button', { name: 'Beállítások', exact: true }).click();
  await page.locator('summary').filter({ hasText: 'Indítási nézet' }).click();
  await page.getByRole('radio', { name: 'Mindig Kalandpolc' }).check();
  await page.reload();
  await expect(nav.getByRole('button', { name: 'Kalandpolc' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByRole('heading', { name: 'Kalandpolc', exact: true })).toBeVisible();
});

test('a kézi indítási nézet újratöltés után is megmarad', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 630 });
  await openKalandpolc(page);
  const settings = page.getByRole('button', { name: 'Beállítások', exact: true });
  await settings.click();
  await page.locator('summary').filter({ hasText: 'Indítási nézet' }).click();
  await expect(page.getByRole('radio', { name: 'Automatikus' })).toBeChecked();
  await page.getByRole('radio', { name: 'Mindig Folytatás' }).check();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Folytatás', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Tovább a Kalandpolcra' }).click();
  await expect(page.getByRole('heading', { name: 'Kalandpolc', exact: true })).toBeVisible();

  await settings.click();
  await page.locator('summary').filter({ hasText: 'Indítási nézet' }).click();
  await expect(page.getByRole('radio', { name: 'Mindig Folytatás' })).toBeChecked();
  await page.getByRole('radio', { name: 'Mindig Kalandpolc' }).check();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Kalandpolc', exact: true })).toBeVisible();
});
