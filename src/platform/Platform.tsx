import { playerStorage } from '../persistence/playerStorage';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { BackupPanel } from './BackupPanel';
import { OfflineBook } from './OfflineBook';
import { EditorPlaytest } from './EditorPlaytest';
import { App } from '../ui/App';
import { ComicIcon } from '../ui/components/ComicIcon';
import { ProfileLibrary } from './ProfileLibrary';
import {
  adaptProfile,
  assignedProfile,
  readProfiles,
  writeProfiles,
  type Profiles,
} from './profiles';
import { ALL_SLOT_IDS, type SlotId } from '../persistence/saveRepository';
import { localizedContent, localizedLabel, type Adventure, type Locale } from './adventure';
import { builtInCatalog, importedCatalogEntry, type CatalogEntry } from './catalog';
import { AdventureEditor } from './AdventureEditor';
import { HelpGuide } from './HelpGuide';
import { brandName } from './brand';
import { Language, useLanguage } from './language';
import { listImportedAdventures, importAdventure, saveImportedAdventure } from './packages';
import { adventureSaves, migrateSilentSignalSaves } from './saves';
import authoringGuide from '../../docs/adventure-authoring.md?url';
import comicShore from './comic-shore.webp';
import './platform.css';
import './comic.css';

const builtIn = builtInCatalog();
const localeKey = 'kalandjatek:locale';

const startupKey = 'kalandjatek:startup-view';
type StartupView = 'automatic' | 'shelf' | 'resume';
type Section = 'shelf' | 'resume' | 'characters' | 'studio';

function readStartupView(): StartupView {
  const value = playerStorage.getItem(startupKey);
  return value === 'shelf' || value === 'resume' ? value : 'automatic';
}

async function adventureProgress(entry: CatalogEntry) {
  const repository = adventureSaves(entry.manifest.id);
  const results = await Promise.allSettled(ALL_SLOT_IDS.map((slot) => repository.load(slot)));
  const saves = results
    .flatMap((result) => result.status === 'fulfilled' ? [result.value] : [])
    .sort((a, b) => b.metadata.savedAt.localeCompare(a.metadata.savedAt));

  // Only the latest checkpoint of a run determines whether that run can be continued.
  const seenRuns = new Set<string>();
  const unfinished = saves.find(({ state }) => {
    if (state.runId && seenRuns.has(state.runId)) return false;
    if (state.runId) seenRuns.add(state.runId);
    return state.endingId === null;
  });

  return { entry, latest: saves[0]?.metadata, unfinished: unfinished?.metadata };
}

function AdventureCard({
  adventure,
  onPlay,
  onPreview,
  latest,
}: {
  adventure: CatalogEntry;
  latest?: SlotId;
  onPlay: (slot?: SlotId) => void;
  onPreview: () => void;
}) {
  const { manifest, coverUrl } = adventure;
  const { locale, t } = useLanguage();
  const difficulty = {
    easy: t('Könnyű', 'Easy'),
    normal: t('Normál', 'Normal'),
    hard: t('Nehéz', 'Hard'),
  };
  const title = localizedLabel(manifest.title, locale);
  return (
    <article className="shelf-book">
      <div className="book-frame">
        <button
          type="button"
          className="book-cover"
          aria-label={t('Kaland megnyitása', 'Open adventure')}
          aria-describedby={`book-${manifest.id}`}
          onClick={() => onPlay()}
        >
          {coverUrl ? (
            <img src={coverUrl} alt="" loading="lazy" />
          ) : (
            <span className="book-emblem" aria-hidden="true">
              {title.slice(0, 1)}
            </span>
          )}
        </button>
        <h2 id={`book-${manifest.id}`} className="book-cover__title">
          {title}
        </h2>
      </div>
      <div className="shelf-book__caption">
        <p>
          {localizedLabel(manifest.genre, locale)} · {difficulty[manifest.difficulty]} · {manifest.minutes} {t('perc', 'min')}
        </p>
        {manifest.contentNote && <p className="muted">{localizedLabel(manifest.contentNote, locale)}</p>}
        <details>
          <summary>{t('További lehetőségek', 'More options')}</summary>
          <button type="button" onClick={onPreview}>{t('Beleolvasás', 'Read a sample')}</button>
          <OfflineBook entry={adventure} />
        </details>
        {latest && (
          <button type="button" className="shelf-continue" onClick={() => onPlay(latest)}>
            {t('Folytatás', 'Continue')}
          </button>
        )}
      </div>
    </article>
  );
}

export function Platform() {
  const [locale, setLocale] = useState<Locale>(() =>
    playerStorage.getItem(localeKey) === 'en' ? 'en' : 'hu',
  );
  const [section, setSection] = useState<Section>();
  const [startupView, setStartupView] = useState(readStartupView);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [genresOpen, setGenresOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState('');
  const [backupRevision, setBackupRevision] = useState(0);
  const [readingStyle, setReadingStyle] = useState(() => playerStorage.getItem('kalandjatek:reading') ?? 'standard');
  const [readingSize, setReadingSize] = useState(() => playerStorage.getItem('kalandjatek:reading-size') ?? 'default');
  const [saved, setSaved] = useState<Awaited<ReturnType<typeof adventureProgress>>[]>([]);
  const [library, setLibrary] = useState<Profiles>(() => {
    try {
      return readProfiles();
    } catch {
      return { version: 1, profiles: [], defaultId: null, assignments: {} };
    }
  });
  const [imported, setImported] = useState<Adventure[]>([]);
  const [active, setActive] = useState<{ adventure: Adventure; slot?: SlotId; preview?: boolean }>();
  const [createFor, setCreateFor] = useState<Adventure>();
  const [editing, setEditing] = useState<{ adventure: Adventure; builtIn: boolean } | 'new'>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const adventures = useMemo(
    () => [
      ...builtIn,
      ...imported
        .filter((entry) => !builtIn.some((built) => built.manifest.id === entry.manifest.id))
        .map(importedCatalogEntry),
    ],
    [imported],
  );
  const adventure = active?.adventure;
  const content = useMemo(
    () => adventure && localizedContent(adventure, locale),
    [adventure, locale],
  );
  const repo = useMemo(() => active && adventureSaves(active.adventure.manifest.id), [active]);
  const isHu = locale === 'hu';
  const genres = [...new Map(adventures.map(({ manifest }) => [manifest.genre.hu, manifest.genre])).values()];
  const spotlight = adventures.find(({ manifest }) => manifest.id === 'lantern-keeper')
    ?? adventures[0];
  const ongoing = saved
    .flatMap(({ entry, unfinished }) => unfinished ? [{ entry, save: unfinished }] : [])
    .sort((a, b) => b.save.savedAt.localeCompare(a.save.savedAt));
  const shelfLabel = brandName[locale];
  const resumeLabel = isHu ? 'Folytatás' : 'Continue';
  const settingsLabel = isHu ? 'Beállítások' : 'Settings';
  const normalizedSearch = search.trim().toLocaleLowerCase(locale);
  const visibleAdventures = [...adventures].sort((a, b) =>
    Number(b === spotlight) - Number(a === spotlight),
  ).filter(({ manifest }) =>
    (!genre || manifest.genre.hu === genre) &&
    (!normalizedSearch || [manifest.title, manifest.genre].some((label) =>
      localizedLabel(label, locale).toLocaleLowerCase(locale).includes(normalizedSearch),
    )),
  );
  const temporaryStorage = useSyncExternalStore(playerStorage.subscribe, playerStorage.isTemporary);
  const [editorStorageError, setEditorStorageError] = useState('');
  const profile = adventure && assignedProfile(library, adventure.manifest.id);
  const portableHero = useMemo(
    () =>
      profile && adventure && content
        ? adaptProfile(profile, adventure.manifest, content, locale)
        : undefined,
    [profile, adventure, content, locale],
  );

  function navigate(next: Section) {
    setSection(next);
    setSettingsOpen(false);
    setGenresOpen(false);
    setJournalOpen(false);
    setPlaying(false);
    setCreateFor(undefined);
    setActive(undefined);
    setEditing(undefined);
    setNotice('');
    setError('');
  }
  useEffect(() => {
    let active = true;
    void Promise.resolve()
      .then(() => {
        migrateSilentSignalSaves();
        return listImportedAdventures();
      })
      .then((entries) => {
        if (active) setImported(entries);
      })
      .catch((err: unknown) => {
        if (active) setEditorStorageError(String(err));
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (active || !ready) return;
    let current = true;
    void Promise.all(adventures.map(adventureProgress)).then((progress) => {
      if (!current) return;
      setSaved(progress);
      setSection((selected) =>
        selected ?? (startupView === 'automatic'
          ? (progress.some(({ unfinished }) => unfinished) ? 'resume' : 'shelf')
          : startupView),
      );
    });
    return () => { current = false; };
  }, [active, adventures, ready, backupRevision, startupView]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [section, adventure, journalOpen]);

  useEffect(() => {
    playerStorage.setItem(localeKey, locale);
    document.documentElement.lang = locale;
    document.title = brandName[locale];
    document
      .querySelectorAll('meta[name="application-name"], meta[name="apple-mobile-web-app-title"]')
      .forEach((meta) => meta.setAttribute('content', brandName[locale]));
    document
      .querySelector('link[rel="manifest"]')
      ?.setAttribute(
        'href',
        `${import.meta.env.BASE_URL}${locale === 'hu' ? 'manifest.webmanifest' : 'manifest.en.webmanifest'}`,
      );
  }, [locale]);

  async function storeAdventure(entry: Adventure) {
    if (builtIn.some((existing) => existing.manifest.id === entry.manifest.id))
      throw new Error(
        isHu
          ? 'Ez egy beépített kaland azonosítója. A másolathoz válassz másik azonosítót.'
          : 'This ID belongs to a built-in adventure. Choose another ID for your copy.',
      );
    await saveImportedAdventure(entry);
    setImported((current) => [
      ...current.filter((existing) => existing.manifest.id !== entry.manifest.id),
      entry,
    ]);
  }

  async function openAdventure(entry: CatalogEntry, action: 'play' | 'edit' | 'preview', slot?: SlotId) {
    setBusy(true);
    setError('');
    try {
      const adventure = await entry.load();
      if (action !== 'edit') {
        setSettingsOpen(false);
        setJournalOpen(false);
        setPlaying(false);
        setActive({ adventure, slot, preview: action === 'preview' });
      } else setEditing({ adventure, builtIn: entry.builtIn });
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  const settingsButton = (
    <button
      type="button"
      className="comic-icon-button"
      aria-label={settingsLabel}
      aria-expanded={settingsOpen}
      disabled={busy}
      onClick={() => setSettingsOpen(!settingsOpen)}
    >
      <ComicIcon name="settings" />
    </button>
  );

  return (
    <Language.Provider value={locale}>
      <div className="platform comic-platform" data-reading-style={readingStyle} data-reading-size={readingSize}>
        {!playing && (
          <header className="platform-bar">
            <button
              type="button"
              className="platform-home"
              aria-label={isHu ? 'Vissza a Kalandpolcra' : 'Back to Adventure Shelf'}
              disabled={busy}
              onClick={() => navigate('shelf')}
            >
              <ComicIcon name="book" />
              <span>{shelfLabel}</span>
            </button>
            {settingsButton}
          </header>
        )}
        <nav className="platform-nav" aria-label={isHu ? 'Fő navigáció' : 'Main navigation'}>
          {([
            ['shelf', 'book', shelfLabel],
            ['resume', 'play', resumeLabel],
          ] as const).map(([key, icon, label]) => (
            <button
              key={key}
              type="button"
              aria-current={section === key ? 'page' : undefined}
              disabled={busy}
              onClick={() => navigate(key)}
            >
              <ComicIcon name={icon} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        {section === undefined && (
          <p className="app-shell" role="status">{isHu ? 'Kalandpolc betöltése…' : 'Loading Adventure Shelf…'}</p>
        )}
        {settingsOpen && (
          <section className="comic-settings" aria-label={settingsLabel}>
            <header className="comic-settings__header">
              <h2>{settingsLabel}</h2>
              <button type="button" className="comic-icon-button" aria-label={isHu ? 'Beállítások bezárása' : 'Close settings'} onClick={() => setSettingsOpen(false)}>×</button>
            </header>
            <fieldset className="comic-settings__startup">
              <legend>{isHu ? 'Indítási nézet' : 'Startup view'}</legend>
              {([
                ['automatic', 'Automatikus', 'Automatic'],
                ['shelf', 'Mindig Kalandpolc', 'Always Adventure Shelf'],
                ['resume', 'Mindig Folytatás', 'Always Continue'],
              ] as const).map(([value, hu, en]) => (
                <div key={value}>
                  <label>
                    <input
                      type="radio"
                      name="startup-view"
                      value={value}
                      checked={startupView === value}
                      onChange={() => {
                        playerStorage.setItem(startupKey, value);
                        setStartupView(value);
                      }}
                    />
                    {isHu ? hu : en}
                  </label>
                  {value === 'automatic' && <p>{isHu
                    ? 'Ha van folyamatban lévő kaland, a Folytatás nyílik meg. Egyébként a Kalandpolc.'
                    : 'Open Continue if an adventure is in progress. Otherwise, open Adventure Shelf.'}</p>}
                </div>
              ))}
            </fieldset>
            <label>
              {isHu ? 'Nyelv' : 'Language'}{' '}
              <select value={locale} onChange={(event) => setLocale(event.target.value as Locale)}>
                <option value="hu">Magyar</option>
                <option value="en">English</option>
              </select>
            </label>
            <label>{isHu ? 'Olvasási téma' : 'Reading theme'}
              <select value={readingStyle} onChange={(event) => {
                setReadingStyle(event.target.value);
                playerStorage.setItem('kalandjatek:reading', event.target.value);
              }}><option value="standard">{isHu ? 'Könyv témája' : 'Book theme'}</option><option value="muted">{isHu ? 'Meleg szürke' : 'Warm grey'}</option></select>
            </label>
            <label>{isHu ? 'Betűméret' : 'Text size'}
              <select value={readingSize} onChange={(event) => {
                setReadingSize(event.target.value);
                playerStorage.setItem('kalandjatek:reading-size', event.target.value);
              }}><option value="default">{isHu ? 'Alap' : 'Default'}</option><option value="large">{isHu ? 'Nagy' : 'Large'}</option><option value="largest">{isHu ? 'Extra nagy' : 'Extra large'}</option></select>
            </label>
            <BackupPanel ids={adventures.map((entry) => entry.manifest.id)} onRestore={(profiles) => {
              setLibrary(profiles);
              setBackupRevision((revision) => revision + 1);
            }} />
            <button type="button" className="btn btn--secondary" onClick={() => navigate('characters')}>
              {isHu ? 'Karakterek' : 'Characters'}
            </button>
            <button type="button" className="btn btn--secondary" onClick={() => navigate('studio')}>
              {isHu ? 'Történetszerkesztő' : 'Story editor'}
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              aria-haspopup="dialog"
              onClick={() => setHelpOpen(true)}
            >
              {isHu ? 'Súgó' : 'Help'}
            </button>
          </section>
        )}
        {helpOpen && <HelpGuide onClose={() => setHelpOpen(false)} />}
        {temporaryStorage && (
          <p role="status" className="app-shell player-storage-notice">
            {isHu
              ? 'A böngésző nem tud minden játékadatot tartósan menteni. Az átmeneti adatok az oldal bezárásakor vagy újratöltésekor elveszhetnek.'
              : 'The browser cannot persist all player data. Temporary data may be lost when you close or reload the page.'}
          </p>
        )}
        {adventure && active?.preview && (
          <EditorPlaytest adventure={adventure} node={adventure.content.story.nodes.find(({ id }) => id === adventure.content.story.startNodeId)!} onClose={() => navigate('shelf')} quick />
        )}
        {adventure && content && repo && !active?.preview && (
          <App
            key={adventure.manifest.id}
            content={content}
            manifest={adventure.manifest}
            saveRepository={repo}
            initialSlot={active?.slot}
            portableHero={portableHero}
            onCreateCharacter={() => {
              navigate('characters');
              setCreateFor(adventure);
            }}
            onLibrary={() => navigate('shelf')}
            journalOpen={journalOpen}
            onJournalChange={setJournalOpen}
            onPlayingChange={setPlaying}
            readerSettings={settingsButton}
            resolveIllustration={(nodeId) => {
              const image = adventure.illustrations[nodeId];
              if (!image && adventure.manifest.id === 'lantern-keeper' && nodeId === content.story.startNodeId) {
                return {
                  url: comicShore,
                  alt: isHu ? 'Lámpás a ködös mólón, a távolban világítótoronnyal.' : 'A lantern on the misty pier with a lighthouse in the distance.',
                };
              }
              return (
                image && {
                  url: adventure.images[image.path],
                  alt:
                    locale === adventure.manifest.defaultLocale
                      ? image.alt
                      : (adventure.translations[`image.${nodeId}.alt`] ?? image.alt),
                }
              );
            }}
          />
        )}
        {!adventure && section === 'studio' && editing && (
          <AdventureEditor
            key={editing === 'new' ? 'new' : editing.adventure.manifest.id}
            adventure={editing === 'new' ? undefined : editing.adventure}
            isBuiltIn={editing !== 'new' && editing.builtIn}
            onSave={storeAdventure}
            onClose={() => setEditing(undefined)}
          />
        )}
        {!adventure && section === 'characters' && (
          <div className="comic-library-journal">
            <ProfileLibrary
              library={library}
              createForAdventureId={createFor?.manifest.id}
              adventures={adventures}
              onChange={(next) => {
                writeProfiles(next);
                setLibrary(next);
              }}
              onCloseCreator={() => {
                if (!createFor) return;
                navigate('shelf');
                setActive({ adventure: createFor });
              }}
            />
          </div>
        )}
        {!adventure && section === 'resume' && (
          <main className="app-shell comic-resume">
            <h1>{resumeLabel}</h1>
            {busy && <p role="status">{isHu ? 'Kaland betöltése…' : 'Loading adventure…'}</p>}
            {error && <p role="alert" className="error-text">{error}</p>}
            {ongoing.length > 0 ? (
              <div className="comic-resume__grid" data-count={Math.min(ongoing.length, 3)}>
                {ongoing.map(({ entry, save }) => {
                  const title = localizedLabel(entry.manifest.title, locale);
                  return (
                    <article className="comic-resume__cover" key={entry.manifest.id}>
                      {entry.coverUrl && <img src={entry.coverUrl} alt="" />}
                      <div className="comic-resume__caption">
                        <h2>{title}</h2>
                        <button
                          type="button"
                          className="btn btn--primary"
                          aria-label={isHu ? `Folytatás – ${title}` : `Continue – ${title}`}
                          disabled={busy}
                          onClick={() => void openAdventure(entry, 'play', save.slotId)}
                        >
                          <ComicIcon name="play" />
                          {resumeLabel}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="comic-resume__empty">
                <p>{isHu ? 'Nincs folyamatban lévő kalandod.' : 'You have no adventures in progress.'}</p>
                <button type="button" className="btn btn--secondary" onClick={() => navigate('shelf')}>
                  {isHu ? 'Tovább a Kalandpolcra' : 'Browse Adventure Shelf'}
                </button>
              </div>
            )}
          </main>
        )}
        {!adventure && section === 'shelf' && (
          <main className="app-shell bookshelf">
            <div className="bookshelf-heading">
              <div className="bookshelf-toolbar">
                <h1>{shelfLabel}</h1>
                <div className="bookshelf-tools">
                  <button
                    type="button"
                    className="btn btn--secondary"
                    aria-expanded={genresOpen}
                    aria-pressed={genre ? true : undefined}
                    onClick={() => setGenresOpen(!genresOpen)}
                  >
                    <ComicIcon name="filter" />
                    {isHu ? 'Műfaj' : 'Genre'}
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    aria-label={isHu ? 'Keresés' : 'Search'}
                    aria-expanded={searchOpen}
                    onClick={() => {
                      setSearchOpen(!searchOpen);
                      if (searchOpen) setSearch('');
                    }}
                  >
                    <ComicIcon name="search" />
                  </button>
                </div>
              </div>
              {searchOpen && (
                <label className="comic-search">
                  {isHu ? 'Keresés a kalandok között' : 'Search adventures'}
                  <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
                </label>
              )}
              {genresOpen && (
                <div className="comic-filters" role="group" aria-label={isHu ? 'Műfajok' : 'Genres'}>
                  <button type="button" aria-pressed={!genre} onClick={() => setGenre('')}>
                    {isHu ? 'Mind' : 'All'}
                  </button>
                  {genres.map((label) => (
                    <button key={label.hu} type="button" aria-pressed={genre === label.hu} onClick={() => setGenre(label.hu)}>
                      {localizedLabel(label, locale)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {busy && <p role="status">{isHu ? 'Kaland betöltése…' : 'Loading adventure…'}</p>}
            {error && (
              <p role="alert" className="error-text">
                {error}
              </p>
            )}
            <div className="shelf-grid">
              {ready &&
                visibleAdventures.map((entry) => (
                  <AdventureCard
                    key={entry.manifest.id}
                    adventure={entry}
                    latest={saved.find((progress) => progress.entry.manifest.id === entry.manifest.id)?.latest?.slotId}
                    onPreview={() => { if (!busy) void openAdventure(entry, 'preview'); }}
                    onPlay={(slot) => {
                      if (!busy) void openAdventure(entry, 'play', slot);
                    }}
                  />
                ))}
            </div>
            {ready && !visibleAdventures.length && (
              <p>{isHu ? 'Nincs találat.' : 'No adventures found.'}</p>
            )}
          </main>
        )}
        {!adventure && section === 'studio' && !editing && (
          <main className="app-shell">
            <div className="library-header">
              <h1>{isHu ? 'Történetszerkesztő' : 'Story editor'}</h1>
              <div className="topbar__actions">
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => setEditing('new')}
                >
                  {isHu ? 'Új kaland szerkesztése' : 'Create an adventure'}
                </button>
                <a
                  href={authoringGuide}
                  download="adventure-authoring.md"
                  className="btn btn--secondary"
                >
                  {isHu ? 'AI szerzői útmutató' : 'AI authoring guide'}
                </a>
                <label className="btn btn--secondary zip-upload">
                  {isHu ? 'ZIP importálása' : 'Import ZIP'}
                  <input
                    type="file"
                    accept=".zip,application/zip"
                    disabled={busy}
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      if (!file) return;
                      setBusy(true);
                      setError('');
                      setNotice('');
                      try {
                        const entry = await importAdventure(file);
                        if (adventures.some(({ manifest }) => manifest.id === entry.manifest.id))
                          throw new Error(
                            isHu
                              ? 'Már van ilyen azonosítójú kaland. A szerkesztőben adj új azonosítót a csomagnak.'
                              : 'An adventure with this ID already exists. Give the package a new ID in the editor.',
                          );
                        await storeAdventure(entry);
                        setNotice(
                          isHu
                            ? 'A kaland bekerült a helyi könyvtárba.'
                            : 'Adventure added to your local library.',
                        );
                      } catch (err) {
                        setError(String(err));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                </label>
              </div>
            </div>
            {busy && <p role="status">{isHu ? 'Kaland betöltése…' : 'Loading adventure…'}</p>}
            {notice && <p role="status">{notice}</p>}
            {(error || editorStorageError) && (
              <p role="alert" className="error-text">
                {error || editorStorageError}
              </p>
            )}
            <div className="studio-list">
              {ready &&
                adventures.map((entry) => (
                  <article className="studio-row" key={entry.manifest.id}>
                    <div>
                      <h2>{localizedLabel(entry.manifest.title, locale)}</h2>
                      <p className="muted">
                        {entry.builtIn
                          ? isHu
                            ? 'Beépített · másolatként szerkeszthető'
                            : 'Built in · edit a copy'
                          : isHu
                            ? 'Helyi kaland'
                            : 'Local adventure'}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      disabled={busy}
                      onClick={() => void openAdventure(entry, 'edit')}
                    >
                      {isHu ? 'Szerkesztés' : 'Edit'}
                    </button>
                  </article>
                ))}
            </div>
          </main>
        )}
      </div>
    </Language.Provider>
  );
}
