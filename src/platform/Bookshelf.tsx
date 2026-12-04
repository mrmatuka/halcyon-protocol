import { useEffect, useRef, useState, type UIEvent } from 'react';
import { BookArt } from './BookArt';
import { ComicIcon } from '../ui/components/ComicIcon';
import { localizedLabel } from './adventure';
import { readDiscoveries } from './discoveries';
import type { CatalogEntry } from './catalog';
import { useLanguage } from './language';
import type { ShelfLayout } from './shelfLayouts';

type ShelfBook = Pick<
  CatalogEntry,
  'coverUrl' | 'localCover' | 'builtIn' | 'offlineAvailable' | 'downloadBytes' | 'bookType'
> & {
  manifest: Pick<CatalogEntry['manifest'], 'id' | 'title' | 'genre' | 'difficulty' | 'minutes'>;
};

function AdventureCard({
  adventure,
  onPlay,
  ongoing = false,
}: {
  adventure: ShelfBook;
  onPlay?: () => void;
  ongoing?: boolean;
}) {
  const { manifest } = adventure;
  const { locale, t } = useLanguage();
  const [downloadableEdition, setDownloadableEdition] = useState<ShelfBook>();
  const showDownloadIcon = downloadableEdition === adventure;
  const titleId = `book-${manifest.id}`;
  const downloadId = `book-download-${manifest.id}`;
  const downloadLabel = t('Letölthető a katalógusból', 'Available to download from the catalog');
  const size =
    adventure.downloadBytes === undefined
      ? undefined
      : new Intl.NumberFormat(locale, {
          style: 'unit',
          unit: 'megabyte',
          maximumFractionDigits: 1,
        }).format(adventure.downloadBytes / 1_000_000);
  const showOngoing = ongoing && !showDownloadIcon;
  const ongoingId = `book-ongoing-${manifest.id}`;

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
  const isNew = Boolean(onPlay) && !showOngoing && readDiscoveries(manifest.id).length === 0;
  const title = localizedLabel(manifest.title, locale);
  const genre = localizedLabel(manifest.genre, locale);
  return (
    <article className="book-card" data-downloadable={showDownloadIcon ? '' : undefined}>
      {onPlay ? (
        <button
          type="button"
          className="book-cover"
          aria-label={t('Kaland megnyitása', 'Open adventure')}
          aria-describedby={
            showDownloadIcon
              ? `${titleId} ${downloadId}`
              : showOngoing
                ? `${titleId} ${ongoingId}`
                : titleId
          }
          onClick={onPlay}
        >
          <BookArt entry={adventure} title={title} />
          {isNew && (
            <span className="book-cover__tag" aria-hidden="true">
              {t('Új', 'New')}
            </span>
          )}
          {showDownloadIcon && (
            <span
              id={downloadId}
              className="book-cover__status"
              role="img"
              aria-label={downloadLabel}
            >
              <ComicIcon name="download" />
              <span aria-hidden="true">
                {t('Letölthető', 'Downloadable')}
                {size && ` · ${size}`}
              </span>
            </span>
          )}
          {showOngoing && (
            <span
              id={ongoingId}
              className="book-cover__status book-cover__status--ongoing"
              role="img"
              aria-label={t('Folyamatban lévő játék', 'Game in progress')}
            >
              <ComicIcon name="play" />
              <span aria-hidden="true">{t('Folyamatban', 'In progress')}</span>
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
        {adventure.bookType && adventure.bookType !== 'story' && (
          <p className="book-card__type" data-testid="book-type">
            {adventure.bookType === 'deduction'
              ? t('Nyomozás', 'Detective case')
              : adventure.bookType === 'timeloop'
                ? t('Időhurok', 'Time loop')
                : t('Felfedezős kaland', 'Exploration adventure')}
          </p>
        )}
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
  /** IDs of books that have an unfinished game; their covers get a progress strip. */
  ongoingIds?: ReadonlySet<string>;
};

function ShelfCarousel<Entry extends ShelfBook>({
  entries,
  onPlay,
  ongoingIds,
}: ShelfBooksProps<Entry>) {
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
            ongoing={ongoingIds?.has(entry.manifest.id)}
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
  ongoingIds,
}: ShelfBooksProps<Entry> & { layout: ShelfLayout }) {
  if (layout === 'carousel')
    return <ShelfCarousel entries={entries} onPlay={onPlay} ongoingIds={ongoingIds} />;

  return (
    <div className="book-grid" data-shelf-layout={layout}>
      {entries.map((entry) => (
        <AdventureCard
          key={entry.manifest.id}
          adventure={entry}
          onPlay={onPlay && (() => onPlay(entry))}
          ongoing={ongoingIds?.has(entry.manifest.id)}
        />
      ))}
    </div>
  );
}
