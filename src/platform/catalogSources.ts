export const manifests = import.meta.glob<unknown>('/adventures/*/manifest.json', {
  eager: true,
  import: 'default',
});
export const json = import.meta.glob<unknown>(
  ['/adventures/*/*.json', '!/adventures/*/manifest.json'],
  {
    import: 'default',
  },
);
export const assets = import.meta.glob<string>('/adventures/*/images/*', {
  eager: true,
  query: '?url',
  import: 'default',
});

export const bundledVersions: Record<string, string> = {};
