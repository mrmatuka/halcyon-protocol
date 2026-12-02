import type { RefObject } from 'react';
import { ComicIcon } from '../../ui/components/ComicIcon';
import { brandName } from '../brand';
import { localizedLabel, type Locale } from '../adventure';
import type { CatalogEntry } from '../catalog';
import { Bookshelf } from '../Bookshelf';
import { PlatformHeading } from '../PlatformHeading';
import type { readShelfLayout } from '../shelfLayouts';

type ShelfScreenProps = {
  locale: Locale;
  genres: { hu: string; en?: string }[];
  genre: string;
  onGenre: (genre: string) => void;
  genresOpen: boolean;
  onGenresOpen: (open: boolean) => void;
  searchOpen: boolean;
  onSearchOpen: (open: boolean) => void;
  search: string;
  onSearch: (search: string) => void;
  searchInput: RefObject<HTMLInputElement | null>;
  busy: boolean;
  error: string;
  ready: boolean;
  visibleAdventures: CatalogEntry[];
  shelfLayout: ReturnType<typeof readShelfLayout>;
  onHelp: () => void;
  onPlay: (entry: CatalogEntry) => void;
  ongoingIds?: ReadonlySet<string>;
};

export function ShelfScreen(p: ShelfScreenProps) {
  const {
    locale,
    genres,
    genre,
    genresOpen,
    searchOpen,
    search,
    searchInput,
    busy,
    error,
    ready,
    visibleAdventures,
    shelfLayout,
    onHelp,
    onPlay,
    ongoingIds,
  } = p;
  const isHu = locale === 'hu';
  const shelfLabel = brandName[locale];
  return (
    <main className="app-shell bookshelf">
      <PlatformHeading
        title={shelfLabel}
        onHelp={onHelp}
        actions={
          <>
            <button
              type="button"
              className="comic-icon-button"
              aria-label={isHu ? 'Műfaj' : 'Genre'}
              aria-expanded={genresOpen}
              data-filtered={genre ? true : undefined}
              onClick={() => p.onGenresOpen(!genresOpen)}
            >
              <ComicIcon name="filter" />
            </button>
            <button
              type="button"
              className="comic-icon-button"
              aria-label={isHu ? 'Keresés' : 'Search'}
              aria-expanded={searchOpen}
              onClick={() => {
                p.onSearchOpen(!searchOpen);
                if (searchOpen) p.onSearch('');
              }}
            >
              <ComicIcon name="search" />
            </button>
          </>
        }
      >
        {searchOpen && (
          <label className="comic-search">
            {isHu ? 'Keresés a kalandok között' : 'Search adventures'}
            <input
              ref={searchInput}
              type="search"
              value={search}
              onChange={(event) => p.onSearch(event.target.value)}
            />
          </label>
        )}
        {genresOpen && (
          <div className="comic-filters" role="group" aria-label={isHu ? 'Műfajok' : 'Genres'}>
            <button type="button" aria-pressed={!genre} onClick={() => p.onGenre('')}>
              {isHu ? 'Mind' : 'All'}
            </button>
            {genres.map((label) => (
              <button
                key={label.hu}
                type="button"
                aria-pressed={genre === label.hu}
                onClick={() => p.onGenre(label.hu)}
              >
                {localizedLabel(label, locale)}
              </button>
            ))}
          </div>
        )}
      </PlatformHeading>
      {busy && <p role="status">{isHu ? 'Kaland betöltése…' : 'Loading adventure…'}</p>}
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      {ready && visibleAdventures.length > 0 && (
        <Bookshelf
          key={
            shelfLayout === 'carousel'
              ? JSON.stringify(visibleAdventures.map(({ manifest }) => manifest.id))
              : shelfLayout
          }
          entries={visibleAdventures}
          layout={shelfLayout}
          ongoingIds={ongoingIds}
          onPlay={(entry) => {
            if (!busy) onPlay(entry);
          }}
        />
      )}
      {ready && !visibleAdventures.length && (
        <p>{isHu ? 'Nincs találat.' : 'No adventures found.'}</p>
      )}
    </main>
  );
}
