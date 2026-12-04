/**
 * Beépített könyvek forrásai. A `_` előtagú (fejlesztői) könyvtárak a kiadási csomagból kizártak;
 * csak a DEV buildben kerülnek be (a `import.meta.env.DEV` ág a build-ből kiesik).
 */
const manifestsRelease = import.meta.glob<unknown>(
  ['/adventures/*/manifest.json', '!/adventures/_*/**'],
  { eager: true, import: 'default' },
);
const jsonRelease = import.meta.glob<unknown>(
  [
    '/adventures/*/*.json',
    '!/adventures/*/manifest.json',
    // A szerzői megoldókulcs és végigjátszás soha nem kerülhet a buildbe.
    '!/adventures/*/answers.json',
    '!/adventures/*/walkthrough.json',
    '!/adventures/_*/**',
  ],
  { import: 'default' },
);
const assetsRelease = import.meta.glob<string>(['/adventures/*/images/*', '!/adventures/_*/**'], {
  eager: true,
  query: '?url',
  import: 'default',
});

/** A fejezetlisták (kicsik) azonnal kellenek: a polc ezekből tudja a könyv típusát. */
const chaptersRelease = import.meta.glob<unknown>(
  ['/adventures/*/chapters.json', '!/adventures/_*/**'],
  { eager: true, import: 'default' },
);

const manifestsDev = import.meta.env.DEV
  ? import.meta.glob<unknown>('/adventures/_*/manifest.json', { eager: true, import: 'default' })
  : {};
const jsonDev = import.meta.env.DEV
  ? import.meta.glob<unknown>(
      [
        '/adventures/_*/*.json',
        '!/adventures/_*/manifest.json',
        '!/adventures/_*/answers.json',
        '!/adventures/_*/walkthrough.json',
      ],
      { import: 'default' },
    )
  : {};

const chaptersDev = import.meta.env.DEV
  ? import.meta.glob<unknown>('/adventures/_*/chapters.json', { eager: true, import: 'default' })
  : {};

export const manifests = { ...manifestsRelease, ...manifestsDev };
export const chapterLists = { ...chaptersRelease, ...chaptersDev };
export const json = { ...jsonRelease, ...jsonDev };
export const assets = assetsRelease;

export const bundledVersions: Record<string, string> = {};
