import { test, expect } from '@playwright/test';
import { openCharacterCreator, openKalandpolc, openShelfBook, navTo } from './openKalandpolc';

test('a Súgó mobilon, magyarul és angolul is megnyitható játék közben', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 630 });
  await openKalandpolc(page);
  const nav = page.getByRole('navigation', { name: 'Fő navigáció' });
  const settings = nav.getByRole('button', { name: 'Beállítások', exact: true });
  const header = page.locator('.platform-heading__bar:visible');
  const headerBounds = await header.boundingBox();
  const helpBounds = await header.getByRole('button', { name: 'Súgó' }).boundingBox();
  for (const name of ['Folytatás', 'Beállítások']) {
    await nav.getByRole('button', { name, exact: true }).click();
    await expect(header.getByRole('heading', { name, exact: true })).toBeVisible();
    expect(await header.boundingBox()).toEqual(headerBounds);
    const button = header.getByRole('button', { name: 'Súgó' });
    expect(await button.boundingBox()).toEqual(helpBounds);
    if (name === 'Folytatás') {
      await button.click();
      await page
        .getByRole('dialog', { name: 'Súgó' })
        .getByRole('button', { name: 'Bezárás' })
        .click();
      await expect(button).toBeFocused();
    }
  }
  await expect(settings).toHaveAttribute('aria-current', 'page');
  await settings.click();
  await expect(settings).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: 'Beállítások bezárása' })).toHaveCount(0);
  const helpButton = page.getByRole('button', { name: 'Súgó', exact: true });
  await helpButton.click();
  const help = page.getByRole('dialog', { name: 'Súgó' });
  await expect(help).toBeVisible();
  await expect(help).toBeInViewport({ ratio: 1 });
  await help.getByText('Tájékozódás a felületen', { exact: true }).click();
  await expect(help.locator('dt', { hasText: 'Folytatás' }).locator('svg')).toBeVisible();
  await expect(help.getByText(/fejléc görgetéskor felül marad/)).toBeVisible();
  await expect(help.getByText(/Az alsó sáv harmadik ikonja.*Indítási nézet sorra/)).toBeVisible();
  await help.getByText('Kaland keresése és indítása', { exact: true }).click();
  await expect(help.getByText(/A cím és a műfaj legfeljebb két-két sort foglal/)).toBeVisible();
  await expect(
    help.getByText(
      /A Beállítások → Könyvespolc → Polc elrendezése sor megnyitása után hat nézet.*Alkalmazás elmenti/,
    ),
  ).toBeVisible();
  await expect(help.getByText(/A Karakterválasztás kártyáin/)).toBeVisible();
  await expect(
    help.getByText(/Folytatás fül kártyáján is megjelenik az Offline letöltve/),
  ).toBeVisible();
  await help.getByText('Térkép és haladás', { exact: true }).click();
  await expect(help.getByText(/Az Útvonalgráf csak az adott menetben/)).toBeVisible();
  await expect(help.getByText(/Korábbi menetek felfedezései kapcsoló/)).toBeVisible();
  await help.getByText('Karakter létrehozása és hozzárendelése', { exact: true }).click();
  await expect(help.getByText('Összes kaland és mentés', { exact: true })).toBeVisible();
  await help.getByText('Kaland szerkesztése, importálása és megosztása', { exact: true }).click();
  await expect(help.getByText('Ellenőrzés, mentés és ZIP', { exact: true })).toBeVisible();
  await help.getByRole('button', { name: 'Bezárás' }).click();
  await expect(help).toHaveCount(0);
  await expect(helpButton).toBeFocused();

  await page.getByLabel('Nyelv').selectOption('en');
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  const englishHelp = page.getByRole('dialog', { name: 'Help' });
  await englishHelp.getByText('Finding your way', { exact: true }).click();
  await expect(
    englishHelp.getByText(/third icon in the bottom bar.*choose Automatic, Always Adventure Shelf/),
  ).toBeVisible();
  await englishHelp.getByText('Finding and starting an adventure', { exact: true }).click();
  await expect(
    englishHelp.getByText(/The title and genre take up to two lines each/),
  ).toBeVisible();
  await expect(
    englishHelp.getByText(/In Settings → Bookshelf → Shelf layout, choose from six layouts/),
  ).toBeVisible();
  await expect(englishHelp.getByText(/The Choose a hero cards/)).toBeVisible();
  await englishHelp.getByText('Map and progress', { exact: true }).click();
  await expect(englishHelp.getByText(/Route graph draws only scenes visited/)).toBeVisible();
  await expect(englishHelp.getByText(/Discoveries from earlier runs combines/)).toBeVisible();
  await expect(englishHelp.getByText('Saving your route', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(englishHelp).toHaveCount(0);

  await navTo(page, 'Adventure Shelf');
  await page
    .getByRole('article')
    .filter({ hasText: 'Silent Signal' })
    .getByRole('button', { name: 'Open adventure' })
    .click();
  await expect(page.getByRole('heading', { name: 'Silent Signal', level: 1 })).toBeVisible();
  await openCharacterCreator(page, true);
  await page.getByLabel('Name', { exact: true }).fill('Alma');
  await page.getByRole('button', { name: 'Save character' }).click();
  await openShelfBook(page, 'Silent Signal', true);
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start adventure' }).click();
  const scene = page.locator('#scene-heading');
  await expect(scene).toBeVisible();
  const title = await scene.innerText();
  // Játékmódban az alsó sáv rejtve van: a Beállítások a játék Menüjéből nyílik.
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeHidden();
  await navTo(page, 'Settings');
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await englishHelp.getByText('Journal, equipment, and saves', { exact: true }).click();
  await expect(englishHelp.getByText('Saves', { exact: true })).toBeVisible();
  await englishHelp.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(scene).toBeHidden();
  await page.getByRole('button', { name: 'Return to game' }).click();
  await expect(scene).toHaveText(title);
  await expect(page.getByRole('region', { name: 'Choices' })).toBeVisible();
});
