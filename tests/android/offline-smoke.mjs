import { chromium } from '@playwright/test';

const browser = await chromium.connectOverCDP(
  process.env.ANDROID_WEBVIEW_CDP ?? 'http://127.0.0.1:9222',
  { noDefaults: true },
);
try {
  const [context] = browser.contexts();
  const page = context.pages()[0] ?? (await context.waitForEvent('page'));
  // Use DOM events in the app's document. The stock Android 13 WebView lacks
  // the visibility API used by Playwright's role queries and pointer checks.
  const click = async (selector, name, articleTitle) => {
    await page.waitForFunction(
      ({ selector, name, articleTitle }) => {
        const button = [...document.querySelectorAll(selector)].find((element) => {
          if (articleTitle && !element.closest('article')?.textContent.includes(articleTitle)) return false;
          const label = element.getAttribute('aria-label') ?? element.textContent;
          return label.trim().includes(name) && !element.disabled && element.getClientRects().length;
        });
        if (!button) return false;
        button.click();
        return true;
      },
      { selector, name, articleTitle },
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
  const openBook = (name) => click('article button', 'Kaland megnyitása', name);
  const count = (selector, text, expected = 1) =>
    page.waitForFunction(({ selector, text, expected }) => {
      const matches = [...document.querySelectorAll(selector)].filter((node) =>
        !text || node.textContent.trim() === text,
      );
      return matches.length === expected;
    }, { selector, text, expected }, { timeout: 10000 });
  const startGame = async () => {
    await click('main button', 'Új játék');
    await click('main button', 'Kaland indítása');
  };

  await click('dialog button', 'Irány a Kalandpolc');
  await count('article', null, 4);
  await settings();
  await count('button', 'Történetszerkesztő', 0);
  await count('summary', 'Játékosmentés exportálása és importálása', 0);
  await click('button', 'Súgó');
  await count('dialog[open] dt', 'Offline könyvek');
  await count('dialog[open] summary', 'Telepítés alkalmazásként (PWA)', 0);
  await click('dialog[open] button', 'Bezárás');
  await chooseLanguage('Nyelv', 'en');
  await click('button', 'Help');
  await count('dialog[open] dt', 'Offline books');
  await click('dialog[open] button', 'Close');
  await chooseLanguage('Language', 'hu');
  await settings();

  await openBook('A ködlámpás őre');
  await count('.offline-book__badge', 'Offline elérhető');
  await startGame();
  await click('main button', 'Felfutsz a toronyba');
  await count('#scene-heading', 'A hideg lámpa');
  await page.reload();
  await click('main button', 'Folytatás – A ködlámpás őre');
  await count('#scene-heading', 'A hideg lámpa');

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
  await count('h1, h2, h3', 'Szállítmány');
} finally {
  await browser.close();
}
