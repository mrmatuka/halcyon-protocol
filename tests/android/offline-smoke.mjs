import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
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
          if (articleTitle && !element.closest('article')?.textContent.includes(articleTitle))
            return false;
          const label = element.getAttribute('aria-label') ?? element.textContent;
          return (
            label.trim().includes(name) && !element.disabled && element.getClientRects().length
          );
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
  const chooseOption = (label, value) =>
    page.evaluate(
      ({ label, value }) => {
        const select = [...document.querySelectorAll('label select')].find((control) =>
          control.closest('label').textContent.trim().startsWith(label),
        );
        if (!select) throw new Error('Missing language selector: ' + label);
        select.value = value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      },
      { label, value },
    );
  const openBook = (name) => click('article button', 'Kaland megnyitása', name);
  const count = (selector, text, expected = 1, timeout = 10000) =>
    page.waitForFunction(
      ({ selector, text, expected }) => {
        const matches = [...document.querySelectorAll(selector)].filter(
          (node) => !text || node.textContent.trim() === text,
        );
        return matches.length === expected;
      },
      { selector, text, expected },
      { timeout },
    );
  const startGame = async () => {
    await click('main button', 'Új játék');
    await click('main button', 'Kaland indítása');
  };

  const evidenceDir = process.env.ANDROID_QA_DIR;
  const measurements = {};
  const capture = async (name) => {
    if (!evidenceDir) return;
    measurements[name] = await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((image) => image.decode()));
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const nav = document.querySelector('.platform-nav').getBoundingClientRect();
      return {
        width: innerWidth,
        height: innerHeight,
        documentWidth: document.documentElement.scrollWidth,
        scrollY,
        navigation: { top: nav.top, bottom: nav.bottom },
        passageFont: document.querySelector('.scene-card__text')
          ? parseFloat(getComputedStyle(document.querySelector('.scene-card__text')).fontSize)
          : null,
      };
    });
    mkdirSync(evidenceDir, { recursive: true });
    const png = execFileSync('adb', ['exec-out', 'screencap', '-p'], {
      maxBuffer: 16 * 1024 * 1024,
    });
    writeFileSync(join(evidenceDir, name + '.png'), png);
    const report = process.argv.some(
      (argument) => argument.startsWith('--upgrade-') || argument.startsWith('--catalog-'),
    )
      ? name + '.json'
      : process.argv.includes('--resume')
        ? 'webview-relaunch.json'
        : 'webview-layout.json';
    writeFileSync(join(evidenceDir, report), JSON.stringify(measurements, null, 2));
  };

  const checkArchive = async (id) => {
    const archived = await page.evaluate(
      (id) =>
        new Promise((resolve, reject) => {
          const open = indexedDB.open('kalandpolc-published-books', 2);
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction('archived', 'readonly');
            const query = tx.objectStore('archived').getAll();
            tx.oncomplete = () => {
              db.close();
              resolve(
                query.result.some(
                  (book) => book.manifest.id === id && book.coverUrl?.startsWith('data:image/'),
                ),
              );
            };
            tx.onabort = () => {
              db.close();
              reject(tx.error);
            };
          };
        }),
      id,
    );
    if (!archived) throw new Error('Opening the bundled book did not retain an offline edition.');
  };

  const continueLantern = async () => {
    await click('nav button', 'Folytatás');
    await click('main button', 'Folytatás – A ködlámpás őre');
    await count('#scene-heading', 'A hideg lámpa');
  };

  const catalogTitles = ['A Háromszor Ellopott Óra', 'Örökölt éjszaka', 'A ködlámpás őre'];
  const showShelf = () => click('nav button', 'Kalandpolc');
  const checkOfflineResumeCard = async () => {
    await click('nav button', 'Folytatás');
    try {
      await page.waitForFunction(
        () =>
          [...document.querySelectorAll('.comic-resume__cover')].some(
            (card) =>
              card.querySelector('[aria-label="Folytatás – A ködlámpás őre"]') &&
              card.querySelector('.offline-book__badge')?.textContent.trim() === 'Offline elérhető',
          ),
        undefined,
        { timeout: 10000 },
      );
    } catch (error) {
      console.log(
        'Catalog QA resume state:',
        await page.evaluate(() => ({
          cards: [...document.querySelectorAll('.comic-resume__caption')].map(
            (card) => card.textContent,
          ),
          lanternSaveKeys: Object.keys(localStorage).filter((key) =>
            key.startsWith('kalandjatek:adventure:lantern-keeper:'),
          ),
        })),
      );
      throw error;
    }
  };

  if (process.argv.includes('--catalog-download')) {
    const catalogUrl = new URL('catalog.json', process.env.VITE_BOOK_CATALOG_URL);
    console.log(
      'Catalog QA WebView:',
      await page.evaluate(() => ({
        userAgent: navigator.userAgent,
        nativeAbortTimeout: typeof AbortSignal.timeout,
      })),
    );
    try {
      await page.waitForFunction(
        async (url) => {
          try {
            return (await fetch(url, { cache: 'no-store' })).ok;
          } catch {
            return false;
          }
        },
        catalogUrl.href,
        { timeout: 45000, polling: 1000 },
      );
    } catch (error) {
      throw new Error('The emulator could not reach the live catalog after enabling networking.', {
        cause: error,
      });
    }
    await page.reload();
    await showShelf();
    for (const title of catalogTitles) {
      await count('article h2, article h3', title, 1, 30000);
      await openBook(title);
      await count('.menu-screen button', 'Letöltés');
      await click('.menu-screen button', 'Letöltés');
      await count('.offline-book__badge', 'Offline elérhető', 1, 45000);
      if (title !== 'A ködlámpás őre') await showShelf();
    }
    await startGame();
    await click('main button', 'Felfutsz a toronyba');
    await count('#scene-heading', 'A hideg lámpa');
    await page.reload();
    await checkOfflineResumeCard();
  } else if (process.argv.includes('--catalog-resume')) {
    await checkOfflineResumeCard();
    await continueLantern();
    await capture('katalogus-mentes-offline');
    for (const title of catalogTitles) {
      await showShelf();
      await openBook(title);
      await count('.offline-book__badge', 'Offline elérhető');
      await count('.menu-screen button', 'Letöltés', 0);
    }
  } else if (process.argv.includes('--upgrade-start')) {
    await click('dialog button', 'Irány a Kalandpolc');
    await count('article', null, 4);
    await openBook('A ködlámpás őre');
    await count('.offline-book__badge', 'Offline elérhető');
    await checkArchive('lantern-keeper');
    await startGame();
    await click('main button', 'Felfutsz a toronyba');
    await count('#scene-heading', 'A hideg lámpa');
    await capture('apk-frissites-elott');
  } else if (process.argv.includes('--upgrade-baseline')) {
    await checkArchive('lantern-keeper');
    await continueLantern();
  } else if (process.argv.includes('--upgrade-resume')) {
    await checkArchive('lantern-keeper');
    await click('nav button', 'Kalandpolc');
    await count('article', null, 1);
    await continueLantern();
    await capture('apk-frissites-utan');
  } else if (process.argv.includes('--resume')) {
    await count('main.comic-resume');
    await capture('folytatas-app-ujrainditas');
    await click('main button', 'Folytatás – Csendes Jel');
    await count('#scene-heading', 'Főzsilip');
    await capture('olvaso-app-ujrainditas');
    for (const choice of [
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
  } else {
    await click('dialog button', 'Irány a Kalandpolc');
    await count('article', null, 1);
    await settings();
    await count('button', 'Történetszerkesztő', 0);
    await count('summary', 'Játékosmentés exportálása és importálása', 0);
    await click('.comic-settings button', 'Súgó');
    await count('dialog[open] dt', 'Offline könyvek');
    await count('dialog[open] summary', 'Telepítés alkalmazásként (PWA)', 0);
    await click('dialog[open] button', 'Bezárás');
    await count('dialog', null, 0);
    await chooseOption('Nyelv', 'en');
    await click('.comic-settings button', 'Help');
    await count('dialog[open] dt', 'Offline books');
    await click('dialog[open] button', 'Close');
    await count('dialog', null, 0);
    await chooseOption('Language', 'hu');
    await click('nav button', 'Kalandpolc');

    if (evidenceDir) {
      for (const [layout, label] of [
        ['album', 'Albumrács'],
        ['index', 'Katalógus'],
        ['feature', 'Kiemelt borító'],
        ['panels', 'Képregényoldal'],
        ['strips', 'Képes sávok'],
        ['carousel', 'Lapozható polc'],
      ]) {
        await settings();
        await click('.comic-settings button', 'Polc elrendezése');
        await click('.shelf-picker__option', label);
        await count('.shelf-picker__viewport [data-shelf-layout="' + layout + '"]');
        await click('.comic-settings button', 'Alkalmazás');
        await click('nav button', 'Kalandpolc');
        await count('[data-shelf-layout="' + layout + '"]');
        await capture('polc-' + layout);
        const header = await page.evaluate(() => {
          const title = document
            .querySelector('.bookshelf .platform-heading__bar h1')
            .getBoundingClientRect();
          const tools = document
            .querySelector('.bookshelf .platform-heading__actions')
            .getBoundingClientRect();
          return { title: title.toJSON(), tools: tools.toJSON() };
        });
        if (
          header.title.right > header.tools.left ||
          header.title.top >= header.tools.bottom ||
          header.tools.top >= header.title.bottom
        ) {
          throw new Error(
            'Shelf title and tools must fit on the same row: ' + JSON.stringify(header),
          );
        }
        const shelf = measurements['polc-' + layout];
        const baseline = measurements['polc-album'];
        if (shelf.width !== baseline.width || shelf.documentWidth > shelf.width) {
          throw new Error('Shelf layout exceeds the viewport: ' + layout);
        }
      }
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await capture('polc-gorgetes');
      await page.evaluate(() => window.scrollTo(0, 0));
    }

    await openBook('Csendes Jel');
    await count('.offline-book__badge', 'Offline elérhető');
    await checkArchive('csendes-jel');

    await click('main button', 'Új játék');
    await capture('karaktervalasztas');
    await click('main button', 'Kaland indítása');
    await click('main button', 'főbejáraton');
    await count('#scene-heading', 'Főzsilip');
    await capture('olvaso');
    if (evidenceDir) {
      await settings();
      await chooseOption('Betűméret', 'largest');
      await click('.comic-settings button', 'Vissza a játékhoz');
      await capture('olvaso-extra-nagy');
      if (!(measurements['olvaso-extra-nagy'].passageFont > measurements.olvaso.passageFont)) {
        throw new Error('The extra-large reading setting did not increase the passage font.');
      }
      await settings();
      await chooseOption('Betűméret', 'default');
      await click('.comic-settings button', 'Vissza a játékhoz');
      await click('main button', 'Térkép');
      await capture('terkep');
      const back = () => execFileSync('adb', ['shell', 'input', 'keyevent', 'KEYCODE_BACK']);
      back();
      await count('.comic-journal', null, 0);
      await count('#scene-heading', 'Főzsilip');
      back();
      await count('.menu-screen');
      back();
      await count('main.bookshelf');
      back();
      await count('main.bookshelf');
      await capture('polc-rendszer-vissza');
    }
    await page.reload();
    await capture('folytatas');
    await click('main button', 'Folytatás – Csendes Jel');
    await count('#scene-heading', 'Főzsilip');
  }
} finally {
  await browser.close();
}
