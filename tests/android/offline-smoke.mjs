import { chromium, expect } from '@playwright/test';

const browser = await chromium.connectOverCDP(
  process.env.ANDROID_WEBVIEW_CDP ?? 'http://127.0.0.1:9222',
  { noDefaults: true },
);
try {
  const [context] = browser.contexts();
  const page = context.pages()[0] ?? (await context.waitForEvent('page'));
  // Use DOM events in the app's document. The stock Android 13 WebView lacks
  // the visibility API used by Playwright's role queries and pointer checks.
  const click = async (selector, name) => {
    await page.waitForFunction(
      ({ selector, name }) => {
        const button = [...document.querySelectorAll(selector)].find((element) => {
          const label = element.getAttribute('aria-label') ?? element.textContent;
          return label.trim().includes(name) && !element.disabled && element.getClientRects().length;
        });
        if (!button) return false;
        button.click();
        return true;
      },
      { selector, name },
      { timeout: 10000 },
    );
  };
  const settings = (name = 'Beállítások') => click('nav button', name);
  const chooseLanguage = (label, value) =>
    page.evaluate(({ label, value }) => {
      const select = [...document.querySelectorAll('label select')].find((control) =>
        control.parentElement.textContent.trim().startsWith(label),
      );
      if (!select) throw new Error('Missing language selector: ' + label);
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }, { label, value });
  const openBook = async (name) => {
    const book = page.locator('article').filter({ hasText: name });
    await book.locator('button[aria-label="Kaland megnyitása"]').evaluate((button) => button.click());
  };
  const startGame = async () => {
    await click('main button', 'Új játék');
    await click('main button', 'Kaland indítása');
  };

  await click('dialog button', 'Irány a Kalandpolc');
  await expect(page.locator('article')).toHaveCount(4);
  await settings();
  await expect(page.locator('button').filter({ hasText: 'Történetszerkesztő' })).toHaveCount(0);
  await expect(page.getByText('Játékosmentés exportálása és importálása', { exact: true })).toHaveCount(0);
  await click('button', 'Súgó');
  await expect(page.locator('dialog[open]').getByText('Offline könyvek', { exact: true })).toBeAttached();
  await expect(page.locator('dialog[open]').getByText('Telepítés alkalmazásként (PWA)', { exact: true })).toHaveCount(0);
  await click('dialog[open] button', 'Bezárás');
  await chooseLanguage('Nyelv', 'en');
  await click('button', 'Help');
  await expect(page.locator('dialog[open]').getByText('Offline books', { exact: true })).toBeAttached();
  await click('dialog[open] button', 'Close');
  await chooseLanguage('Language', 'hu');
  await settings();

  await openBook('A ködlámpás őre');
  await expect(page.getByText('Offline elérhető', { exact: true })).toHaveCount(1);
  await startGame();
  await click('main button', 'Felfutsz a toronyba');
  await expect(page.locator('#scene-heading')).toHaveText('A hideg lámpa');
  await page.reload();
  await click('main button', 'Folytatás – A ködlámpás őre');
  await expect(page.locator('#scene-heading')).toHaveText('A hideg lámpa');

  await click('nav button', 'Kalandpolc');
  await openBook('Csendes Jel');
  await startGame();
  for (const choice of [
    'főbejáraton',
    'lakókörlet felé',
    'Magadhoz veszed a Parancsnoki kártyát',
    'Benézel az orvosi blokkba',
    'bezárod az ajtót és magára hagyod Feldet',
    'Meghallgatod az ajánlatot',
    'Felkapod a mintatartályt',
  ]) {
    await click('main button', choice);
  }
  await expect(page.locator('h1, h2, h3').filter({ hasText: /^Szállítmány$/ })).toHaveCount(1);
} finally {
  await browser.close();
}
