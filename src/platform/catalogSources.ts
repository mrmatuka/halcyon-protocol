export const manifests = import.meta.glob<unknown>(
  ['/adventures/*/manifest.json', '!/adventures/_*/**'],
  {
    eager: true,
    import: 'default',
  },
);
export const json = import.meta.glob<unknown>(
  ['/adventures/*/*.json', '!/adventures/*/manifest.json', '!/adventures/_*/**'],
  {
    import: 'default',
  },
);
export const assets = import.meta.glob<string>(['/adventures/*/images/*', '!/adventures/_*/**'], {
  eager: true,
  query: '?url',
  import: 'default',
});

export const bundledVersions: Record<string, string> = {};
