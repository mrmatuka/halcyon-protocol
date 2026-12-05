import type { RefObject } from 'react';
import { ComicIcon } from '../../ui/components/ComicIcon';
import { brandName } from '../brand';
import { localizedLabel, type Locale } from '../adventure';
import type { CatalogEntry } from '../catalog';
import { bookTypeLabels, type BookType } from '../bookRelease';
import { Bookshelf } from '../Bookshelf';
import { PlatformHeading } from '../PlatformHeading';
import type { readShelfLayout } from '../shelfLayouts';

type ShelfScreenProps = {
  locale: Locale;
  genres: { hu: string; en?: string }[];
  genre: string;
  onGenre: (genre: string) => void;
  bookTypes: readonly BookType[];
  bookType: BookType | '';
  onBookType: (type: BookType | '') => void;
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
    bookTypes,
    bookType,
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
              aria-label={isHu ? 'Szűrés' : 'Filter'}
              aria-expanded={genresOpen}
              data-filtered={genre || bookType ? true : undefined}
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
          <div className="comic-filter-panel">
            {bookTypes.length > 1 && (
              <FilterGroup
                label={isHu ? 'Játéktípus' : 'Game type'}
                allLabel={isHu ? 'Minden típus' : 'All types'}
                value={bookType}
                options={bookTypes.map((type) => ({
                  value: type,
                  label: localizedLabel(bookTypeLabels[type], locale),
                }))}
                onChange={(value) => p.onBookType(value as BookType | '')}
              />
            )}
            <FilterGroup
              label={isHu ? 'Műfaj' : 'Genre'}
              allLabel={isHu ? 'Minden műfaj' : 'All genres'}
              value={genre}
              options={genres.map((label) => ({
                value: label.hu,
                label: localizedLabel(label, locale),
              }))}
              onChange={p.onGenre}
            />
          </div>
        )}
        {!genresOpen && (genre || bookType) && (
          <p className="comic-filter-summary">
            {isHu ? 'Szűrve: ' : 'Filtered: '}
            {[
              bookType && localizedLabel(bookTypeLabels[bookType], locale),
              genre && localizedLabel(genres.find((g) => g.hu === genre) ?? { hu: genre }, locale),
            ]
              .filter(Boolean)
              .join(', ')}
            <button
              type="button"
              onClick={() => {
                p.onGenre('');
                p.onBookType('');
              }}
            >
              {isHu ? 'Szűrés törlése' : 'Clear filter'}
            </button>
          </p>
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

function FilterGroup({
  label,
  allLabel,
  value,
  options,
  onChange,
}: {
  label: string;
  allLabel: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="comic-filter-group">
      <span className="comic-filters__label" aria-hidden="true">
        {label}
      </span>
      <div className="comic-filters" role="group" aria-label={label}>
        <button type="button" aria-pressed={!value} onClick={() => onChange('')}>
          {allLabel}
        </button>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
