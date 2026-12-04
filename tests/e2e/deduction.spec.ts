import { expect, test, type Page } from '@playwright/test';
import { openKalandpolc, openShelfBook, tapInList } from './openKalandpolc';

async function openCase(page: Page) {
  await page.addInitScript(() => localStorage.setItem('kalandjatek:dev-books', '1'));
  await openKalandpolc(page);
  await page.evaluate(() => localStorage.removeItem('kalandjatek:combined:proba-ugy'));
  await openShelfBook(page, 'Próbaügy');
  await page.getByRole('button', { name: /Szalai Vera/ }).click();
  await page.getByRole('button', { name: 'Körülnézel a kazánházban' }).click();
  await expect(page.getByRole('heading', { name: 'Kazánház' })).toBeVisible();
}

async function examine(page: Page, object: string) {
  await tapInList(page, object);
  await page
    .getByRole('region', { name: object })
    .getByRole('button', { name: 'Megvizsgál' })
    .click();
}

const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${name}`) });

test('a próbaügy a jegyzetfüzettel végigjátszható: kérdés, szembesítés, összevetés, vádemelés', async ({
  page,
}) => {
  await openCase(page);
  await examine(page, 'Kazánnapló');
  await page.getByRole('button', { name: 'A hálószobába' }).click();
  await examine(page, 'Mimózás váza');
  await page.getByRole('button', { name: 'Le a kazánházba' }).click();
  await page.getByRole('button', { name: 'Vissza a hallba (kihallgatás)' }).click();

  await expect(page.getByRole('heading', { name: 'Próbaügy', level: 2 })).toBeVisible();
  await expect(tab(page, 'Bizonyítékok')).toHaveText('Bizonyítékok (3)');

  // Kertész: kérdés, majd szembesítés a naplóval.
  await page.getByRole('button', { name: /Mit csinált éjjel\? \(új/ }).click();
  const kertesz = page.getByRole('article', { name: 'Marosi, a kertész' });
  const aludt = kertesz.locator('[data-statement="k_aludt"]');
  await aludt.getByRole('button', { name: 'Szembesít' }).click();
  await aludt.getByRole('button', { name: 'Kazánnapló' }).click();
  await expect(kertesz.locator('[data-statement="k_bevallja"]')).toBeVisible();
  await expect(aludt.getByText('megcáfolva')).toBeVisible();

  // Összevetés: írás + vallomás → a férj írása.
  await tab(page, 'Bizonyítékok').click();
  await page.getByRole('button', { name: /Szálkás kézírás/ }).click();
  await page.getByRole('button', { name: /A kertész vallomása/ }).click();
  // A két kijelölt kártyát piros fonal köti össze a parafatáblán.
  await expect(page.locator('.corkboard__string path')).toBeVisible();
  await page.getByRole('button', { name: 'Összevet' }).click();
  await expect(page.getByRole('button', { name: /A férj írása/ })).toBeVisible();

  // Férj: rossz szembesítés (virágpor) bizalmat visz, a jó (a férj írása) beismerést hoz.
  await tab(page, 'Személyek').click();
  await page.getByRole('button', { name: /Vértessy Gáspár/ }).click();
  await page.getByRole('button', { name: /Az éjszaka \(új/ }).click();
  const ferj = page.getByRole('article', { name: 'Vértessy Gáspár' });
  const fAludt = ferj.locator('[data-statement="f_aludt"]');
  await fAludt.getByRole('button', { name: 'Szembesít' }).click();
  await fAludt.getByRole('button', { name: 'Virágpor' }).click();
  await expect(ferj.getByText('Bizalom: ●')).toBeVisible();
  await fAludt.getByRole('button', { name: 'Szembesít' }).click();
  await fAludt.getByRole('button', { name: 'A férj írása' }).click();
  await expect(ferj.locator('[data-statement="f_beismer"]')).toBeVisible();

  // Mentés és folytatás: újratöltés után ugyanitt.
  await page.reload();
  await openShelfBook(page, 'Próbaügy');
  await expect(page.getByRole('heading', { name: 'Próbaügy', level: 2 })).toBeVisible();
  await tab(page, 'Ügytábla').click();
  const answer = (question: string, option: string) =>
    page
      .getByRole('radiogroup', { name: question })
      .getByRole('radio', { name: option, exact: true })
      .click();
  await answer('Ki vitte a holttestet az üvegházba?', 'A férj');
  await expect(page.getByRole('radio', { name: 'A férj', exact: true })).toBeChecked();
  await answer('Hol halt meg valójában?', 'A hálószobában');
  await page.getByRole('button', { name: 'Vádemelés' }).click();
  await page.getByRole('button', { name: 'Igen, vádat emelek' }).click();
  await expect(page.getByRole('heading', { name: 'Az igazság' })).toBeVisible();
});

test('fekvő telefonon a személylista és a részletek két oszlopban', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openCase(page);
  await page.getByRole('button', { name: 'Vissza a hallba (kihallgatás)' }).click();
  const list = await page.locator('.deduction__people').boundingBox();
  const detail = await page.getByRole('article', { name: 'Marosi, a kertész' }).boundingBox();
  expect(detail!.x).toBeGreaterThan(list!.x + list!.width - 1);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(844);
});
