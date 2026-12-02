import { continueLegacyRun } from './legacySave';
import { test, expect } from '@playwright/test';
import { openCharacterCreator, openKalandpolc, openShelfBook } from './openKalandpolc';

test.describe('F9 – Teljes End-to-End tesztek', () => {
  test('F9.1 – Régi mentés betöltése és első döntés', async ({ page }) => {
    await continueLegacyRun(page, 'vass_dora', 'e2e-start');
    await expect(page.getByRole('heading', { name: 'Leszállás az Ébenholdon' })).toBeVisible();
    await page.getByRole('button', { name: /főbejáraton/i }).click();
    await expect(page.getByRole('heading', { name: 'Főzsilip' })).toBeVisible();
    await page.getByRole('button', { name: 'Térkép', exact: true }).click();
    await expect(page.getByText(/Régi mentésből folytatod/)).toBeVisible();
    const route = page.getByRole('list', { name: /Útvonal/ });
    await expect(route.locator('summary')).toHaveText(['Főzsilip', 'Leszállás az Ébenholdon']);
    await expect(route.locator('[aria-current="step"]')).toContainText('Itt tartasz');
  });

  test('F9.2 – Seedelt teljes végigjátszás: E1 (Néma menekülés)', async ({ page }) => {
    await continueLegacyRun(page, 'vass_dora', 'e2e-e1');
    await page.getByRole('button', { name: /főbejáraton/i }).click();
    await page.getByRole('button', { name: /lakókörlet felé/i }).click();
    await page.getByRole('button', { name: /Parancsnoki kártyát/i }).click();
    await page.getByRole('button', { name: /adótoronyba/i }).click();
    await page.getByRole('button', { name: /Dekódolod/i }).click();
    await page.getByRole('button', { name: /Szembesíted MÁRÁ-t/i }).click();
    await page.getByRole('button', { name: /Kártya: Rövidzár/i }).click();
    // Csendes távozás (nem robbantja fel az állomást -> E1)
    await page.getByRole('button', { name: /csendben elindulsz kifelé/i }).click();
    await page.getByRole('button', { name: /záródó rámpának/i }).click();

    await expect(page.getByRole('heading', { name: 'Néma menekülés' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Kalandpolc', exact: true })).toBeVisible();
  });

  test('F9.3 – Mentés, oldal újratöltése, betöltés és folytatás', async ({ page }) => {
    await continueLegacyRun(page, 'imre_lili', 'e2e-save-reload');
    await page.getByRole('button', { name: /főbejáraton/i }).click();
    await page.getByRole('button', { name: /lakókörlet felé/i }).click();
    await expect(page.getByRole('heading', { name: 'Lakókörlet' })).toBeVisible();

    await page.getByRole('button', { name: /Mentés \/ Betöltés/i }).click();
    await page.getByRole('button', { name: /Mentés: 1\. mentés/i }).click();
    await expect(page.getByText(/Mentve: 1\. mentés/i)).toBeVisible();

    // Oldal teljes újratöltése
    await page.reload();
    await page.getByRole('button', { name: 'Kalandpolc', exact: true }).click();
    await page
      .locator('article')
      .filter({ has: page.getByRole('heading', { name: 'Csendes Jel', exact: true }) })
      .getByRole('button', { name: 'Kaland megnyitása' })
      .click();
    await expect(page.getByRole('heading', { name: 'Csendes Jel' })).toBeVisible();

    await page.getByRole('button', { name: 'Betöltés' }).click();
    await page.getByRole('button', { name: /Betöltés: 1\. mentés/i }).click();
    await expect(page.getByRole('heading', { name: 'Lakókörlet' })).toBeVisible();
    await page.getByRole('button', { name: 'Térkép', exact: true }).click();
    await expect(page.getByRole('list', { name: /Útvonal/ }).getByRole('listitem')).toHaveCount(3);
    await page.getByRole('button', { name: 'Vissza', exact: true }).click();

    // Folytatás
    await page.getByRole('button', { name: /Parancsnoki kártyát/i }).click();
    await expect(page.getByRole('heading', { name: 'Központi folyosó' })).toBeVisible();
  });

  test('F9.4 – Több mentési slot függetlensége', async ({ page }) => {
    await continueLegacyRun(page, 'vass_dora', 'e2e-slots');
    await page.getByRole('button', { name: /főbejáraton/i }).click();
    await expect(page.getByRole('heading', { name: 'Főzsilip' })).toBeVisible();

    // Slot 1: Főzsilip
    await page.getByRole('button', { name: /Mentés \/ Betöltés/i }).click();
    await page.getByRole('button', { name: /Mentés: 1\. mentés/i }).click();
    await page.getByRole('button', { name: 'Bezárás' }).click();

    // Továbblépés -> Labor, mentés Slot 2-be
    await page.getByRole('button', { name: /laboratórium felé/i }).click();
    await expect(page.getByRole('heading', { name: 'Laboratórium' })).toBeVisible();

    await page.getByRole('button', { name: /Mentés \/ Betöltés/i }).click();
    await page.getByRole('button', { name: /Mentés: 2\. mentés/i }).click();

    // Visszatöltés Slot 1-ből -> Főzsilip
    await page.getByRole('button', { name: /Betöltés: 1\. mentés/i }).click();
    await expect(page.getByRole('heading', { name: 'Főzsilip' })).toBeVisible();

    // Visszatöltés Slot 2-ből -> Laboratórium
    await page.getByRole('button', { name: /Mentés \/ Betöltés/i }).click();
    await page.getByRole('button', { name: /Betöltés: 2\. mentés/i }).click();
    await expect(page.getByRole('heading', { name: 'Laboratórium' })).toBeVisible();
  });

  test('F9.5 – Kockadobás megjelenítése és eredmény-visszajelzés', async ({ page }) => {
    await continueLegacyRun(page, 'ko_bence', 'e2e-dice');
    await page.getByRole('button', { name: /szervizaknába/i }).click();
    await expect(page.getByRole('heading', { name: 'Szervizakna' })).toBeVisible();

    await page.getByRole('button', { name: /Hőpatront/i }).click();
    const banner = page.getByRole('status');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText(/Kitartás-próba/i);
    await expect(banner).toContainText(/Dobás:/i);
    await expect(banner).toContainText(/(Siker|Kudarc)/i);
  });

  test('F9.5b – A kockadobás-sáv szövege olvasható kontrasztú (WCAG AA, legalább 4,5:1)', async ({
    page,
  }) => {
    await continueLegacyRun(page, 'ko_bence', 'e2e-dice-contrast');
    await page.getByRole('button', { name: /szervizaknába/i }).click();
    await page.getByRole('button', { name: /Hőpatront/i }).click();
    const banner = page.getByRole('status');
    await expect(banner).toContainText(/Dobás:/i);

    const ratio = await banner.evaluate((element) => {
      const channels = (color: string) => (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      const luminance = ([r, g, b]: number[]) => {
        const linear = (value: number) => {
          const v = value / 255;
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
      };
      const style = getComputedStyle(element);
      const text = luminance(channels(style.color));
      const background = luminance(channels(style.backgroundColor));
      return (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  test('F9.6 – Tárgy megszerzése új választást nyit meg (Parancsnoki kártya -> Reaktor túlterhelés)', async ({
    page,
  }) => {
    await continueLegacyRun(page, 'vass_dora', 'e2e-item-unlock');
    await page.getByRole('button', { name: /főbejáraton/i }).click();
    await page.getByRole('button', { name: /lakókörlet felé/i }).click();
    await page.getByRole('button', { name: /Parancsnoki kártyát/i }).click();

    // A tárgylistában megjelenik a Parancsnoki kártya
    await page.getByRole('button', { name: 'Napló megnyitása' }).click();
    await page.getByRole('button', { name: 'Felszerelés', exact: true }).click();
    await expect(page.getByText('Parancsnoki kártya', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Vissza', exact: true }).click();

    await page.getByRole('button', { name: /adótoronyba/i }).click();
    await page.getByRole('button', { name: /Dekódolod/i }).click();
    await page.getByRole('button', { name: /Szembesíted MÁRÁ-t/i }).click();
    await page.getByRole('button', { name: /Kártya: Rövidzár/i }).click();

    // Az N12-ben a Parancsnoki kártya miatt látható a reaktor túlterhelése választás
    await expect(page.getByRole('heading', { name: 'Az állomás szíve' })).toBeVisible();
    await expect(page.getByRole('button', { name: /reaktor túlterhelését/i })).toBeVisible();
  });
});

test('a felfedezési sáv és a térkép mentés után is a bejárt jeleneteket mutatja mobilon', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 630 });
  await openKalandpolc(page);
  await page.getByRole('button', { name: 'Kalandpolc', exact: true }).click();
  await page
    .getByRole('article')
    .filter({ hasText: 'A ködlámpás őre' })
    .getByRole('button', { name: 'Kaland megnyitása' })
    .click();
  await openCharacterCreator(page);
  await page.getByLabel('Név', { exact: true }).fill('Alma');
  await page.getByRole('button', { name: 'Karakter mentése' }).click();
  await openShelfBook(page, 'A ködlámpás őre');
  await page.getByRole('button', { name: 'Új játék' }).click();
  await page.getByRole('button', { name: 'Kaland indítása' }).click();

  const progress = page.getByRole('progressbar', { name: /Felfedezett jelenetek/ });
  await expect(progress).toHaveAttribute('value', '1');
  const climb = page.getByRole('button', { name: /Felfutsz a toronyba/ });
  await climb.scrollIntoViewIfNeeded();
  await expect(progress).toBeInViewport();
  await climb.click();
  await expect(progress).toHaveAttribute('value', '2');
  await page.getByRole('button', { name: 'Térkép', exact: true }).click();
  const route = page.getByRole('list', { name: /Útvonal/ });
  await expect(route.getByRole('listitem')).toHaveCount(2);
  await expect(route.locator('[aria-current="step"]')).toContainText('A hideg lámpa');
  await expect(route.getByText('A part', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  await page.reload();
  await page.getByRole('button', { name: 'Folytatás – A ködlámpás őre', exact: true }).click();
  await expect(progress).toHaveAttribute('value', '2');
  await page.getByRole('button', { name: /A toronyharanggal jelzel/ }).click();
  await expect(progress).toHaveAttribute('value', '3');
  await page.getByRole('button', { name: 'Térkép', exact: true }).click();
  await expect(route.getByRole('listitem')).toHaveCount(3);
  await expect(route.locator('[aria-current="step"]')).toContainText('A csónak feneke');

  await page.getByRole('button', { name: 'Útvonalgráf', exact: true }).click();
  const graph = page.getByRole('list', { name: 'Felfedezett útvonalgráf', exact: true });
  await expect(graph.getByRole('listitem')).toHaveCount(3);
  await expect(graph.locator('[aria-current="step"]')).toContainText('A csónak feneke');
  await expect(graph.getByRole('button', { name: 'A köd őre', exact: true })).toHaveCount(0);
  await graph.getByRole('button', { name: 'A part', exact: true }).click();
  await expect(page.getByRole('region', { name: 'A part', exact: true })).toContainText(
    'A világítótorony kialszik.',
  );
  await expect(graph.locator('[aria-current="step"]')).toContainText('A csónak feneke');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
