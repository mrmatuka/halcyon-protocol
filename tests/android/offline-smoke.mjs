import { chromium, expect } from '@playwright/test';

const browser = await chromium.connectOverCDP(
  process.env.ANDROID_WEBVIEW_CDP ?? 'http://127.0.0.1:9222',
  { noDefaults: true },
);
try {
  const [context] = browser.contexts();
  const page = context.pages()[0] ?? (await context.waitForEvent('page'));
  // Playwright's actionability checks use a DOM method missing on the stock API 33 WebView.
  function supportActionabilityOnOlderWebView() {
    if (typeof Element.prototype.checkVisibility === 'function') return;
    Object.defineProperty(Element.prototype, 'checkVisibility', {
      configurable: true,
      value() {
        if (this.getClientRects().length === 0) return false;
        for (let node = this; node; node = node.parentElement) {
          if (getComputedStyle(node).contentVisibility === 'hidden') return false;
        }
        return true;
      },
    });
  }

  await page.addInitScript(supportActionabilityOnOlderWebView);
  await page.evaluate(supportActionabilityOnOlderWebView);

  const nav = page.getByRole('navigation', { name: 'Fő navigáció' });
  const settings = nav.getByRole('button', { name: 'Beállítások', exact: true });
  await page.getByRole('button', { name: 'Irány a Kalandpolc', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(4);
  await settings.click();
  await expect(page.getByRole('button', { name: 'Történetszerkesztő', exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByText('Játékosmentés exportálása és importálása', { exact: true }),
  ).toHaveCount(0);
  const help = page.getByRole('dialog', { name: 'Súgó', exact: true });
  await page.getByRole('button', { name: 'Súgó', exact: true }).click();
  await expect(help.getByText('Offline könyvek', { exact: true })).toBeAttached();
  await expect(help.getByText('Telepítés alkalmazásként (PWA)', { exact: true })).toHaveCount(0);
  await help.getByRole('button', { name: 'Bezárás', exact: true }).click();
  await page.getByLabel('Nyelv').selectOption('en');
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  const englishHelp = page.getByRole('dialog', { name: 'Help', exact: true });
  await expect(englishHelp.getByText('Offline books', { exact: true })).toBeAttached();
  await englishHelp.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByLabel('Language').selectOption('hu');
  await settings.click();

  await page
    .getByRole('article')
    .filter({ hasText: 'A ködlámpás őre' })
    .getByRole('button', { name: 'Kaland megnyitása' })
    .click();
  await expect(page.getByText('Offline elérhető', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Új játék', exact: true }).click();
  await page.getByRole('button', { name: 'Kaland indítása', exact: true }).click();
  await page.getByRole('button', { name: /Felfutsz a toronyba/ }).click();
  await expect(page.locator('#scene-heading')).toHaveText('A hideg lámpa');
  await page.reload();
  await page.getByRole('button', { name: 'Folytatás – A ködlámpás őre', exact: true }).click();
  await expect(page.locator('#scene-heading')).toHaveText('A hideg lámpa');

  await nav.getByRole('button', { name: 'Kalandpolc', exact: true }).click();
  await page
    .getByRole('article')
    .filter({ hasText: 'Csendes Jel' })
    .getByRole('button', { name: 'Kaland megnyitása' })
    .click();
  await page.getByRole('button', { name: 'Új játék', exact: true }).click();
  await page.getByRole('button', { name: 'Kaland indítása', exact: true }).click();
  for (const choice of [
    /főbejáraton/,
    /lakókörlet felé/,
    /Magadhoz veszed a Parancsnoki kártyát/,
    /Benézel az orvosi blokkba/,
    /bezárod az ajtót és magára hagyod Feldet/,
    /Meghallgatod az ajánlatot/,
    /Felkapod a mintatartályt/,
  ]) {
    await page.getByRole('button', { name: choice }).click();
  }
  await expect(page.getByRole('heading', { name: 'Szállítmány', exact: true })).toBeVisible();
} finally {
  await browser.close();
}
