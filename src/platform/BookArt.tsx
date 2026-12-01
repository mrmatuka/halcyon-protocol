import { useEffect, useState } from 'react';
import type { CatalogEntry } from './catalog';

export function BookArt({
  entry,
  title,
}: {
  entry: Pick<CatalogEntry, 'coverUrl' | 'localCover'>;
  title: string;
}) {
  const [resolved, setResolved] = useState<{ entry: typeof entry; url?: string }>();
  const [failedUrl, setFailedUrl] = useState<string>();
  const url = entry.localCover
    ? resolved?.entry === entry
      ? resolved.url
      : undefined
    : entry.coverUrl;

  useEffect(() => {
    if (!entry.localCover) return;
    let active = true;
    void entry
      .localCover()
      .catch(() => undefined)
      .then((local) => {
        if (active) setResolved({ entry, url: local ?? entry.coverUrl });
      });
    return () => {
      active = false;
    };
  }, [entry]);

  return url && failedUrl !== url ? (
    <img src={url} alt="" loading="lazy" onError={() => setFailedUrl(url)} />
  ) : (
    <span className="book-emblem" aria-hidden="true">
      {title.slice(0, 1)}
    </span>
  );
}
