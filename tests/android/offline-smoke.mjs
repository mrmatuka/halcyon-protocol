import { chromium, expect } from '@playwright/test';

const browser = await chromium.connectOverCDP(
  process.env.ANDROID_WEBVIEW_CDP ?? 'http://127.0.0.1:9222',
  { noDefaults: true },
);
try {
  const [context] = browser.contexts();
  const page = context.pages()[0] ?? (await context.waitForEvent('page'));
  // The stock API 33 WebView lacks the visibility API used by Playwright pointer actions.
  const chooseLanguage = (label, value) =>
    page.getByLabel(label).evaluate((select, next) => {
      select.value = next;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);

  const nav = page.getByRole('navigation', { name: 'Fő navigáció' });
  const settings = nav.getByRole('button', { name: 'Beállítások', exact: true });
  await page
    .getByRole('button', { name: 'Irány a Kalandpolc', exact: true })
    .evaluate((button) => button.click());
  await expect(page.getByRole('article')).toHaveCount(4);
  await settings.evaluate((button) => button.click());
  await expect(page.getByRole('button', { name: 'Történetszerkesztő', exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByText('Játékosmentés exportálása és importálása', { exact: true }),
  ).toHaveCount(0);
  const help = page.getByRole('dialog', { name: 'Súgó', exact: true });
  await page
    .getByRole('button', { name: 'Súgó', exact: true })
    .evaluate((button) => button.click());
  await expect(help.getByText('Offline könyvek', { exact: true })).toBeAttached();
  await expect(help.getByText('Telepítés alkalmazásként (PWA)', { exact: true })).toHaveCount(0);
  await help
    .getByRole('button', { name: 'Bezárás', exact: true })
    .evaluate((button) => button.click());
  await chooseLanguage('Nyelv', 'en');
  await page
    .getByRole('button', { name: 'Help', exact: true })
    .evaluate((button) => button.click());
  const englishHelp = page.getByRole('dialog', { name: 'Help', exact: true });
  await expect(englishHelp.getByText('Offline books', { exact: true })).toBeAttached();
  await englishHelp
    .getByRole('button', { name: 'Close', exact: true })
    .evaluate((button) => button.click());
  await chooseLanguage('Language', 'hu');
  await settings.evaluate((button) => button.click());

  await page
    .getByRole('article')
    .filter({ hasText: 'A ködlámpás őre' })
    .getByRole('button', { name: 'Kaland megnyitása' })
    .evaluate((button) => button.click());
  await expect(page.getByText('Offline elérhető', { exact: true })).toHaveCount(1);
  await page
    .getByRole('button', { name: 'Új játék', exact: true })
    .evaluate((button) => button.click());
  await page
    .getByRole('button', { name: 'Kaland indítása', exact: true })
    .evaluate((button) => button.click());
  await page
    .getByRole('button', { name: /Felfutsz a toronyba/ })
    .evaluate((button) => button.click());
  await expect(page.locator('#scene-heading')).toHaveText('A hideg lámpa');
  await page.reload();
  await page
    .getByRole('button', { name: 'Folytatás – A ködlámpás őre', exact: true })
    .evaluate((button) => button.click());
  await expect(page.locator('#scene-heading')).toHaveText('A hideg lámpa');

  await nav
    .getByRole('button', { name: 'Kalandpolc', exact: true })
    .evaluate((button) => button.click());
  await page
    .getByRole('article')
    .filter({ hasText: 'Csendes Jel' })
    .getByRole('button', { name: 'Kaland megnyitása' })
    .evaluate((button) => button.click());
  await page
    .getByRole('button', { name: 'Új játék', exact: true })
    .evaluate((button) => button.click());
  await page
    .getByRole('button', { name: 'Kaland indítása', exact: true })
    .evaluate((button) => button.click());
  for (const choice of [
    /főbejáraton/,
    /lakókörlet felé/,
    /Magadhoz veszed a Parancsnoki kártyát/,
    /Benézel az orvosi blokkba/,
    /bezárod az ajtót és magára hagyod Feldet/,
    /Meghallgatod az ajánlatot/,
    /Felkapod a mintatartályt/,
  ]) {
    await page.getByRole('button', { name: choice }).evaluate((button) => button.click());
  }
  await expect(page.getByRole('heading', { name: 'Szállítmány', exact: true })).toHaveCount(1);
} finally {
  await browser.close();
}
