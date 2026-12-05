import { expect, test } from '@playwright/test';
import { navTo, openKalandpolc } from './openKalandpolc';

test('mind a hat polcelrendezés választható, szűrhető és elfér mobilon és asztali nézetben', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await openKalandpolc(page);
  const settings = page.getByRole('button', { name: 'Beállítások', exact: true });
  const shelfTab = page
    .getByRole('navigation')
    .getByRole('button', { name: 'Kalandpolc', exact: true });
  const layoutRow = page.getByRole('button', { name: /Polc elrendezése/ });
  const preview = page.getByRole('region', { name: 'Előnézet', exact: true });
  const displayedPreview = preview.locator('[data-shelf-layout]');
  const back = page.getByRole('button', { name: 'Vissza', exact: true });
  const apply = page.getByRole('button', { name: 'Alkalmazás', exact: true });
  const layouts = [
    ['album', 'Albumrács'],
    ['index', 'Katalógus'],
    ['feature', 'Kiemelt borító'],
    ['panels', 'Képregényoldal'],
    ['strips', 'Képes sávok'],
    ['carousel', 'Lapozható polc'],
  ] as const;
  const mobileRows: Record<string, number[]> = {
    album: [2, 2, 2, 1],
    index: [1, 1, 1, 1, 1, 1, 1],
    feature: [1, 2, 2, 2],
    panels: [1, 2, 1, 1, 2],
    strips: [1, 1, 1, 1, 1, 1, 1],
    carousel: [7],
  };
  const books = page.getByRole('article');
  const shelf = page.locator('.bookshelf [data-shelf-layout]');
  const searchToggle = page.getByRole('button', { name: 'Keresés', exact: true });

  await expect(shelf).toHaveAttribute('data-shelf-layout', 'album');
  const largeText = await page.addStyleTag({ content: 'html { font-size: 150%; }' });
  const title = await page.getByRole('heading', { name: 'Kalandpolc', exact: true }).boundingBox();
  const search = await searchToggle.boundingBox();
  expect(title!.x + title!.width).toBeLessThanOrEqual(search!.x);
  expect(title!.y).toBeLessThan(search!.y + search!.height);
  expect(search!.y).toBeLessThan(title!.y + title!.height);
  await largeText.evaluate((style) => style.parentNode?.removeChild(style));
  await settings.click();
  await layoutRow.click();
  await expect(page.getByRole('radio')).toHaveCount(layouts.length);
  await expect(page.getByRole('radio', { name: 'Albumrács', exact: true })).toBeChecked();
  await page.getByRole('radio', { name: 'Katalógus', exact: true }).check();
  await expect(displayedPreview).toHaveAttribute('data-shelf-layout', 'index');
  await expect(shelf).toHaveAttribute('data-shelf-layout', 'album');
  await expect(preview.getByRole('article')).toHaveCount(4);
  await expect(preview.getByRole('button', { name: 'Kaland megnyitása' })).toHaveCount(0);
  await back.click();
  await expect(layoutRow).toBeFocused();
  await expect(layoutRow).toContainText('Albumrács');
  await shelfTab.click();

  for (const [value, label] of layouts) {
    await settings.click();
    await layoutRow.click();
    await page.getByRole('radio', { name: label, exact: true }).check();
    await expect(displayedPreview).toHaveAttribute('data-shelf-layout', value);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await apply.click();
    await expect(layoutRow).toContainText(label);
    await shelfTab.click();
    await expect(shelf).toHaveAttribute('data-shelf-layout', value);
    await expect(books.getByRole('heading')).toHaveText([
      'A ködlámpás őre',
      'Csendes Jel',
      'Feketevíz',
      'A Háromszor Ellopott Óra',
      'Örökölt éjszaka',
      'A tizenharmadik szoba',
      'Az üvegház',
    ]);
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 700 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    const rows = await books.evaluateAll((cards) => {
      const counts = new Map<number, number>();
      for (const card of cards) {
        const top = Math.round(card.getBoundingClientRect().top);
        counts.set(top, (counts.get(top) ?? 0) + 1);
      }
      return [...counts.values()];
    });
    expect(rows).toEqual(mobileRows[value]);
    await searchToggle.click();
    await expect(page.getByRole('searchbox')).toBeFocused();
    await page.getByRole('searchbox').fill('150x');
    await expect(page.getByText('Nincs találat.')).toBeVisible();
    await page.getByRole('searchbox').fill('Örökölt');
    await expect(books).toHaveCount(1);
    await expect(books.getByRole('heading')).toHaveText('Örökölt éjszaka');
    await searchToggle.click();
  }

  await page.reload();
  await expect(shelf).toHaveAttribute('data-shelf-layout', 'carousel');
  const controls = page.getByRole('group', { name: 'Polc lapozása' });
  const track = shelf.locator('.book-carousel__track');
  const previous = controls.getByRole('button', { name: 'Előző borító' });
  const next = controls.getByRole('button', { name: 'Következő borító' });
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(controls.getByRole('button', { name: 'Csendes Jel', exact: true })).toHaveAttribute(
    'aria-current',
    'true',
  );
  await expect.poll(() => track.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  await previous.click();
  await expect.poll(() => track.evaluate((element) => element.scrollLeft)).toBe(0);
  await track.evaluate((element) => element.scrollTo({ left: element.scrollWidth }));
  await expect(next).toBeDisabled();
  await expect(controls.getByRole('button', { name: 'Az üvegház', exact: true })).toHaveAttribute(
    'aria-current',
    'true',
  );
  await controls.getByRole('button', { name: 'Csendes Jel', exact: true }).click();
  await books
    .filter({ hasText: 'Csendes Jel' })
    .getByRole('button', { name: 'Kaland megnyitása' })
    .click();
  await expect(page.getByRole('heading', { name: 'Csendes Jel', exact: true })).toBeVisible();

  // Könyvben (játékmód) az alsó sáv rejtve van: a Beállítások a polcra visszatérve érhető el.
  await navTo(page, 'Beállítások');
  await page.getByLabel('Nyelv').selectOption('en');
  await page.getByRole('button', { name: /Shelf layout.*Swipeable shelf/ }).click();
  await expect(page.getByRole('radio', { name: 'Swipeable shelf', exact: true })).toBeChecked();
  await expect(page.getByRole('region', { name: 'Preview', exact: true })).toContainText(
    'The Lantern Keeper',
  );
});
