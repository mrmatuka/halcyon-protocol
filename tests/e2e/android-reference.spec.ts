import { expect, test } from '@playwright/test';
import { openKalandpolc } from './openKalandpolc';

test.use({
  viewport: { width: 393, height: 760 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
});

test('Android vizuális referencia: a hat polcnézet és egy mentett játék', async ({
  page,
}, testInfo) => {
  const capture = async (name: string) => {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.evaluate(async () => {
      await Promise.all(Array.from(document.images, (image) => image.decode()));
    });
    const screenshot = await page.screenshot({
      animations: 'disabled',
      caret: 'hide',
      path: testInfo.outputPath(name + '.png'),
    });
    await testInfo.attach(name, { body: screenshot, contentType: 'image/png' });
  };

  await openKalandpolc(page);
  const nav = page.getByRole('navigation', { name: 'Fő navigáció' });
  const settings = nav.getByRole('button', { name: 'Beállítások', exact: true });
  await expect(nav.getByRole('button', { name: 'Kalandpolc' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  for (const [layout, label] of [
    ['album', 'Albumrács'],
    ['index', 'Katalógus'],
    ['feature', 'Kiemelt borító'],
    ['panels', 'Képregényoldal'],
    ['strips', 'Képes sávok'],
    ['carousel', 'Lapozható polc'],
  ]) {
    await settings.click();
    await page.getByRole('button', { name: /Polc elrendezése/ }).click();
    await page.getByRole('radio', { name: label, exact: true }).check();
    await page.getByRole('button', { name: 'Alkalmazás', exact: true }).click();
    await nav.getByRole('button', { name: 'Kalandpolc', exact: true }).click();
    await expect(page.locator('[data-shelf-layout]')).toHaveAttribute('data-shelf-layout', layout);
    await capture('polc-' + layout);
  }
  await page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'A ködlámpás őre', exact: true }) })
    .getByRole('button', { name: 'Kaland megnyitása' })
    .click();
  await page.getByRole('button', { name: 'Új játék', exact: true }).click();
  await capture('karaktervalasztas');
  await page.getByRole('button', { name: /^Kaland indítása/ }).click();
  await page.getByRole('button', { name: /Felfutsz a toronyba/ }).click();
  await expect(page.locator('#scene-heading')).toHaveText('A hideg lámpa');
  await capture('olvaso');
  await page.getByRole('button', { name: 'Térkép', exact: true }).click();
  await capture('terkep');

  await page.reload();
  await expect(nav.getByRole('button', { name: 'Folytatás' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await capture('folytatas');
  await page.getByRole('button', { name: 'Folytatás – A ködlámpás őre', exact: true }).click();
  await expect(page.locator('#scene-heading')).toHaveText('A hideg lámpa');
});
