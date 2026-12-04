import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { bookPackagePath } from '../../src/platform/bookRelease';
import { buildBookRelease } from '../../tools/lib/bookPublication';

test('downloads a published book and continues its earlier edition while the catalog is offline', async ({
  page,
}) => {
  const directory = await mkdtemp(join(tmpdir(), 'kaland-content-e2e-'));
  const id = 'published-fixture';
  const firstTitle = 'Távoli kaland – első kiadás';
  const secondTitle = 'Távoli kaland – második kiadás';
  try {
    await cp(resolve('adventures/lantern-keeper'), directory, { recursive: true });
    const path = join(directory, 'manifest.json');
    const manifest = JSON.parse(await readFile(path, 'utf8'));
    manifest.id = id;
    manifest.title.hu = firstTitle;
    await writeFile(path, JSON.stringify(manifest));
    const first = await buildBookRelease(directory, id);
    manifest.title.hu = secondTitle;
    await writeFile(path, JSON.stringify(manifest));
    const second = await buildBookRelease(directory, id);
    let editions = [first.release];
    let offline = false;
    let interrupted = true;
    await page.route('https://catalog.example.test/**', async (route) => {
      if (offline) return route.abort('internetdisconnected');
      const path = new URL(route.request().url()).pathname.slice(1);
      const headers = { 'Access-Control-Allow-Origin': '*' };
      if (path === 'catalog.json') {
        return route.fulfill({ json: { version: 1, books: { [id]: editions } }, headers });
      }
      if (path === bookPackagePath(first.release) && interrupted) {
        interrupted = false;
        return route.fulfill({ body: Buffer.from([1, 2, 3]), headers });
      }
      if (path === bookPackagePath(first.release)) {
        return route.fulfill({ body: Buffer.from(first.archive), headers });
      }
      return route.fulfill({ status: 404, headers });
    });
    const openFromShelf = (name: string) =>
      page
        .getByRole('article')
        .filter({ hasText: name })
        .getByRole('button', { name: 'Kaland megnyitása', exact: true })
        .click();

    await page.goto('/');
    await page.getByRole('button', { name: 'Irány a Kalandpolc', exact: true }).click();
    await openFromShelf(firstTitle);
    await expect(page.getByRole('heading', { name: firstTitle, exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Új játék', exact: true })).toHaveCount(0);
    const download = page.getByRole('button', { name: 'Letöltés', exact: true });
    await expect(download).toBeVisible();
    expect(interrupted).toBe(true);
    await download.click();
    await expect(page.getByRole('alert')).toContainText('A könyv letöltése nem sikerült.');
    await download.click();
    await expect(page.getByText('Offline elérhető', { exact: true })).toBeVisible({
      timeout: 15000,
    });
    await page.getByRole('button', { name: 'Új játék', exact: true }).click();
    await page.getByRole('button', { name: /^Kaland indítása/ }).click();
    await page.getByRole('button', { name: /Felfutsz a toronyba/ }).click();
    await expect(page.locator('#scene-heading')).toHaveText('A hideg lámpa');
    await page
      .getByRole('navigation')
      .getByRole('button', { name: 'Folytatás', exact: true })
      .click();
    await expect(
      page
        .getByRole('article')
        .filter({ hasText: firstTitle })
        .getByText('Offline elérhető', { exact: true }),
    ).toBeVisible();

    editions = [second.release, first.release];
    await page.reload();
    await page
      .getByRole('navigation')
      .getByRole('button', { name: 'Kalandpolc', exact: true })
      .click();
    await expect(page.getByRole('heading', { name: secondTitle, exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: firstTitle, exact: true })).toHaveCount(0);
    offline = true;
    await page.reload();
    await page.getByRole('button', { name: 'Folytatás – ' + firstTitle, exact: true }).click();
    await expect(page.locator('#scene-heading')).toHaveText('A hideg lámpa');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('restores a bundled edition from local archives after it leaves the APK snapshot', async ({
  page,
}) => {
  await page.route('https://catalog.example.test/**', (route) =>
    route.abort('internetdisconnected'),
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'Irány a Kalandpolc', exact: true }).click();
  await page
    .getByRole('article')
    .filter({ hasText: 'Csendes Jel' })
    .getByRole('button', { name: 'Kaland megnyitása', exact: true })
    .click();
  await page.getByRole('button', { name: 'Új játék', exact: true }).click();
  await page.getByRole('button', { name: /^Kaland indítása/ }).click();
  await page.getByRole('button', { name: /főbejáraton/ }).click();
  await expect(page.locator('#scene-heading')).toHaveText('Főzsilip');

  // On the next launch the app has a different APK snapshot with no local copy of the old edition.
  await page.route('**/.androidCatalogSources.ts*', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: 'export const manifests = {}, json = {}, assets = {}, chapterLists = {}, bundledVersions = {};',
    }),
  );
  await page.reload();
  await page.getByRole('button', { name: 'Folytatás – Csendes Jel', exact: true }).click();
  await expect(page.locator('#scene-heading')).toHaveText('Főzsilip');
  await expect(page.locator('main img[src^="data:image/"]').first()).toBeVisible();
});

test('ships only Silent Signal and downloads the other starter books from the catalog', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 });
  const snapshot = JSON.parse(await readFile('content/android-catalog-books.json', 'utf8'));
  const published = await Promise.all(
    Object.entries(snapshot.books).map(async ([id, digest]) => {
      const book = await buildBookRelease(resolve('adventures', id), id);
      expect(book.release.contentVersion).toBe(digest);
      return book;
    }),
  );
  const catalog = {
    version: 1,
    books: Object.fromEntries(published.map(({ release }) => [release.manifest.id, [release]])),
  };
  let online = false;
  const downloaded = new Set<string>();
  await page.route('https://catalog.example.test/**', async (route) => {
    if (!online) return route.abort('internetdisconnected');
    const path = new URL(route.request().url()).pathname.slice(1);
    const headers = { 'Access-Control-Allow-Origin': '*' };
    if (path === 'catalog.json') return route.fulfill({ json: catalog, headers });
    const book = published.find(({ release }) => bookPackagePath(release) === path);
    if (!book) return route.fulfill({ status: 404, headers });
    downloaded.add(book.release.manifest.id);
    return route.fulfill({ body: Buffer.from(book.archive), headers });
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Irány a Kalandpolc', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Csendes Jel', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Kaland megnyitása', exact: true }).click();
  await expect(page.getByText('Offline elérhető', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Letöltés', exact: true })).toHaveCount(0);
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Kalandpolc', exact: true })
    .click();

  online = true;
  await page.reload();
  await expect(page.getByRole('article')).toHaveCount(4);
  const downloadable = page.getByRole('img', { name: 'Letölthető a katalógusból', exact: true });
  await expect(downloadable).toHaveCount(3);
  await expect(
    page.getByRole('article').filter({ hasText: 'Csendes Jel' }).locator(downloadable),
  ).toHaveCount(0);
  for (const { release } of published.filter(
    ({ release }) => release.manifest.id !== 'csendes-jel',
  )) {
    const card = page.getByRole('article').filter({ hasText: release.manifest.title.hu });
    const cover = card.getByRole('button', { name: 'Kaland megnyitása', exact: true });
    await expect(cover.locator(downloadable)).toBeVisible();
    await expect(cover).toHaveAccessibleDescription(/Letölthető a katalógusból/);
    await cover.click();
    await expect(page.getByText(/Letöltés mérete/)).toBeVisible();
    await page.getByRole('button', { name: 'Letöltés', exact: true }).click();
    await expect(page.getByText('Offline elérhető', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page
      .getByRole('navigation')
      .getByRole('button', { name: 'Kalandpolc', exact: true })
      .click();
    await expect(card).toBeVisible();
    await expect(card.locator(downloadable)).toHaveCount(0);
  }
  expect([...downloaded].sort()).toEqual([
    'haromszor-ellopott-ora',
    'lantern-keeper',
    'orokolt-ejszaka',
  ]);

  const lantern = page.getByRole('article').filter({ hasText: 'A ködlámpás őre' });
  await lantern.getByRole('button', { name: 'Kaland megnyitása' }).click();
  await page.getByRole('button', { name: 'Új játék', exact: true }).click();
  await page.getByRole('button', { name: /^Kaland indítása/ }).click();
  await expect(page.locator('#scene-heading')).toBeVisible();

  online = false;
  await page.reload();
  await page.getByRole('button', { name: 'Folytatás – A ködlámpás őre', exact: true }).waitFor();
  const resumeCover = page.locator('.comic-resume__cover img');
  await expect
    .poll(() => resumeCover.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Kalandpolc', exact: true })
    .click();
  await expect
    .poll(() =>
      lantern.locator('.book-cover img').evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(page.getByRole('article')).toHaveCount(4);
  await page
    .getByRole('article')
    .filter({ hasText: 'A ködlámpás őre' })
    .getByRole('button', { name: 'Kaland megnyitása', exact: true })
    .click();
  await expect(page.getByText('Offline elérhető', { exact: true })).toBeVisible();

  const settings = page.getByRole('button', { name: 'Beállítások', exact: true });
  const androidBack = () =>
    page.evaluate(() => {
      window.dispatchEvent(new Event('kalandpolc:android-back'));
    });
  await settings.click();
  const layoutRow = page.getByRole('button', { name: /Polc elrendezése/ });
  await layoutRow.click();
  await page.getByRole('radio', { name: 'Kiemelt borító', exact: true }).check();
  await expect(page.getByRole('region', { name: 'Előnézet' }).getByRole('article')).toHaveCount(4);
  await androidBack();
  await expect(layoutRow).toBeFocused();
  await expect(layoutRow).toContainText('Albumrács');
  const startup = page.locator('summary').filter({ hasText: 'Indítási nézet' });
  await startup.click();
  await expect(page.getByRole('radio', { name: 'Automatikus', exact: true })).toBeVisible();
  await androidBack();
  await expect(startup).toBeFocused();
  await expect(page.getByRole('radio', { name: 'Automatikus', exact: true })).toBeHidden();
  await androidBack();
  await expect(page.getByText('Offline elérhető', { exact: true })).toBeVisible();
  await settings.click();
  await page.getByRole('button', { name: 'Súgó', exact: true }).click();
  const help = page.getByRole('dialog', { name: 'Súgó' });
  await help.getByText('Kaland keresése és indítása', { exact: true }).click();
  await expect(help.getByText(/borító alján a Letölthető sáv/)).toBeVisible();
  await help.getByRole('button', { name: 'Bezárás' }).click();
  await page.getByLabel('Nyelv').selectOption('en');
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  const englishHelp = page.getByRole('dialog', { name: 'Help' });
  await englishHelp.getByText('Finding and starting an adventure', { exact: true }).click();
  await expect(englishHelp.getByText(/Downloadable strip at the bottom of a cover/)).toBeVisible();
});
