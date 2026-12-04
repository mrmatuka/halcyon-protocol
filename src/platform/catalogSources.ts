/**
 * Beépített könyvek forrásai. A `_` előtagú (fejlesztői) könyvtárak a kiadási csomagból kizártak;
 * csak a DEV buildben kerülnek be (a `import.meta.env.DEV` ág a build-ből kiesik).
 */
const manifestsRelease = import.meta.glob<unknown>(
  ['/adventures/*/manifest.json', '!/adventures/_*/**'],
  { eager: true, import: 'default' },
);
const jsonRelease = import.meta.glob<unknown>(
  ['/adventures/*/*.json', '!/adventures/*/manifest.json', '!/adventures/_*/**'],
  { import: 'default' },
);
const assetsRelease = import.meta.glob<string>(['/adventures/*/images/*', '!/adventures/_*/**'], {
  eager: true,
  query: '?url',
  import: 'default',
});

const manifestsDev = import.meta.env.DEV
  ? import.meta.glob<unknown>('/adventures/_*/manifest.json', { eager: true, import: 'default' })
  : {};
const jsonDev = import.meta.env.DEV
  ? import.meta.glob<unknown>(['/adventures/_*/*.json', '!/adventures/_*/manifest.json'], {
      import: 'default',
    })
  : {};

export const manifests = { ...manifestsRelease, ...manifestsDev };
export const json = { ...jsonRelease, ...jsonDev };
export const assets = assetsRelease;

export const bundledVersions: Record<string, string> = {};
