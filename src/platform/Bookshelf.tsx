import { useEffect, useRef, useState, type UIEvent } from 'react';
import { BookArt } from './BookArt';
import { ComicIcon } from '../ui/components/ComicIcon';
import { localizedLabel } from './adventure';
import type { CatalogEntry } from './catalog';
import { useLanguage } from './language';
import type { ShelfLayout } from './shelfLayouts';

type ShelfBook = Pick<CatalogEntry, 'coverUrl' | 'localCover' | 'builtIn' | 'offlineAvailable'> & {
  manifest: Pick<CatalogEntry['manifest'], 'id' | 'title' | 'genre' | 'difficulty' | 'minutes'>;
};

function AdventureCard({ adventure, onPlay }: { adventure: ShelfBook; onPlay?: () => void }) {
  const { manifest } = adventure;
  const { locale, t } = useLanguage();
  const [downloadableEdition, setDownloadableEdition] = useState<ShelfBook>();
  const showDownloadIcon = downloadableEdition === adventure;
  const titleId = `book-${manifest.id}`;
  const downloadId = `book-download-${manifest.id}`;
  const downloadLabel = t('Letölthető a katalógusból', 'Available to download from the catalog');

  useEffect(() => {
    if (adventure.builtIn || !adventure.offlineAvailable) return;
    let active = true;
    void adventure
      .offlineAvailable()
      .catch(() => false)
      .then((downloaded) => {
        if (active) setDownloadableEdition(downloaded ? undefined : adventure);
      });
    return () => {
      active = false;
    };
  }, [adventure]);

  const difficulty = {
    easy: t('Könnyű', 'Easy'),
    normal: t('Normál', 'Normal'),
    hard: t('Nehéz', 'Hard'),
  };
  const title = localizedLabel(manifest.title, locale);
  const genre = localizedLabel(manifest.genre, locale);
  return (
    <article className="book-card">
      {onPlay ? (
        <button
          type="button"
          className="book-cover"
          aria-label={t('Kaland megnyitása', 'Open adventure')}
          aria-describedby={showDownloadIcon ? `${titleId} ${downloadId}` : titleId}
          onClick={onPlay}
        >
          <BookArt entry={adventure} title={title} />
          {showDownloadIcon && (
            <span
              id={downloadId}
              className="book-cover__download"
              role="img"
              aria-label={downloadLabel}
            >
              <ComicIcon name="download" />
            </span>
          )}
        </button>
      ) : (
        <div className="book-cover">
          <BookArt entry={adventure} title={title} />
        </div>
      )}
      <div className="book-card__caption">
        <h2 id={onPlay ? titleId : undefined} title={title}>
          {title}
        </h2>
        <p className="book-card__genre" title={genre}>
          {genre}
        </p>
        <p>
          {difficulty[manifest.difficulty]} · {manifest.minutes} {t('perc', 'min')}
        </p>
      </div>
    </article>
  );
}

type ShelfBooksProps<Entry extends ShelfBook> = {
  entries: readonly Entry[];
  onPlay?: (entry: Entry) => void;
};

function ShelfCarousel<Entry extends ShelfBook>({ entries, onPlay }: ShelfBooksProps<Entry>) {
  const { locale, t } = useLanguage();
  const track = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const selectedIndex = Math.min(activeIndex, entries.length - 1);

  function showBook(index: number) {
    const list = track.current;
    const card = list?.children.item(index);
    if (!list || !(card instanceof HTMLElement)) return;

    list.scrollTo({ left: card.offsetLeft - (list.clientWidth - card.offsetWidth) / 2 });
    setActiveIndex(index);
  }

  function updateSelection(event: UIEvent<HTMLDivElement>) {
    const list = event.currentTarget;
    const center = list.scrollLeft + list.clientWidth / 2;
    let nearest = 0;
    let distance = Infinity;
    for (const [index, card] of Array.from(list.children).entries()) {
      if (!(card instanceof HTMLElement)) continue;
      const offset = Math.abs(card.offsetLeft + card.offsetWidth / 2 - center);
      if (offset >= distance) continue;
      nearest = index;
      distance = offset;
    }
    setActiveIndex(nearest);
  }

  return (
    <div data-shelf-layout="carousel">
      <div className="book-carousel__track" ref={track} onScroll={updateSelection}>
        {entries.map((entry) => (
          <AdventureCard
            key={entry.manifest.id}
            adventure={entry}
            onPlay={onPlay && (() => onPlay(entry))}
          />
        ))}
      </div>
      {entries.length > 1 && (
        <div
          className="book-carousel__controls"
          role="group"
          aria-label={t('Polc lapozása', 'Browse covers')}
        >
          <button
            type="button"
            className="btn btn--secondary"
            aria-label={t('Előző borító', 'Previous cover')}
            disabled={selectedIndex <= 0}
            onClick={() => showBook(selectedIndex - 1)}
          >
            ‹
          </button>
          <div className="book-carousel__thumbs">
            {entries.map((entry, index) => {
              const { manifest } = entry;
              const title = localizedLabel(manifest.title, locale);
              return (
                <button
                  key={manifest.id}
                  type="button"
                  aria-label={title}
                  aria-current={selectedIndex === index ? 'true' : undefined}
                  onClick={() => showBook(index)}
                >
                  <BookArt entry={entry} title={title} />
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="btn btn--secondary"
            aria-label={t('Következő borító', 'Next cover')}
            disabled={selectedIndex >= entries.length - 1}
            onClick={() => showBook(selectedIndex + 1)}
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}

export function Bookshelf<Entry extends ShelfBook>({
  entries,
  layout,
  onPlay,
}: ShelfBooksProps<Entry> & { layout: ShelfLayout }) {
  if (layout === 'carousel') return <ShelfCarousel entries={entries} onPlay={onPlay} />;

  return (
    <div className="book-grid" data-shelf-layout={layout}>
      {entries.map((entry) => (
        <AdventureCard
          key={entry.manifest.id}
          adventure={entry}
          onPlay={onPlay && (() => onPlay(entry))}
        />
      ))}
    </div>
  );
}
