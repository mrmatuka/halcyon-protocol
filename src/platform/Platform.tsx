import { androidBuild } from './environment';
import { AndroidUpdates } from './AndroidUpdates';
import { playerStorage } from '../persistence/playerStorage';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { BackupPanel } from './BackupPanel';
import { BookArt } from './BookArt';
import { BookDetails } from './BookDetails';
import { Bookshelf } from './Bookshelf';
import { readShelfLayout, shelfLayoutKey, shelfLayouts } from './shelfLayouts';
import { OfflineBook } from './OfflineBook';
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
import { readAndroidBookCatalog, releasedBooks, remoteBooks } from './remoteBooks';
import { bookEngineVersion, type BookCatalog } from './bookRelease';
import { archiveBundledBook, archivedBookEntry, remoteEditionOfBundledBook } from './bundledBooks';
import { remoteBookStorage, type ArchivedBook } from './remoteBookStorage';
import { AdventureEditor } from './AdventureEditor';
import { HelpGuide } from './HelpGuide';
import { WelcomeDialog } from './WelcomeDialog';
import { brandName } from './brand';
import { Language } from './language';
import { listImportedAdventures, importAdventure, saveImportedAdventure } from './packages';
import { adventureSaves, migrateBundledBookSaves, migrateSilentSignalSaves } from './saves';
import authoringGuide from '../../docs/adventure-authoring.md?url';
import comicShore from './comic-shore.webp';
import './platform.css';
import './comic.css';

const builtIn = builtInCatalog();
const catalogUrl = import.meta.env.VITE_BOOK_CATALOG_URL as string | undefined;
const remote = androidBuild && catalogUrl ? remoteBooks(catalogUrl) : undefined;
const bundledIds = new Set(builtIn.map(({ manifest }) => manifest.id));
type ActiveAdventure = { adventure: Adventure; slot?: SlotId; entry?: CatalogEntry };
const localeKey = 'kalandjatek:locale';

const startupKey = 'kalandjatek:startup-view';
type StartupView = 'automatic' | 'shelf' | 'resume';
type Section = 'shelf' | 'resume' | 'characters' | 'studio';

function readStartupView(): StartupView {
  const value = playerStorage.getItem(startupKey);
  return value === 'shelf' || value === 'resume' ? value : 'automatic';
}

async function adventureProgress(entry: CatalogEntry) {
  const repository = adventureSaves(entry.manifest.id, playerStorage, entry.version);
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

  return { entry, unfinished: unfinished?.metadata };
}

export function Platform() {
  const [locale, setLocale] = useState<Locale>(() =>
    playerStorage.getItem(localeKey) === 'en' ? 'en' : 'hu',
  );
  const [section, setSection] = useState<Section>();
  const [startupView, setStartupView] = useState(readStartupView);
  const [shelfLayout, setShelfLayout] = useState(() => readShelfLayout(playerStorage.getItem(shelfLayoutKey)));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const [welcomeOpen, setWelcomeOpen] = useState(() => playerStorage.getItem(localeKey) === null);
  const [helpView, setHelpView] = useState<'general' | 'install'>();
  const [journalOpen, setJournalOpen] = useState(false);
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
  const [active, setActive] = useState<ActiveAdventure>();
  const [bookDetails, setBookDetails] = useState<CatalogEntry>();
  const [archived, setArchived] = useState<ArchivedBook[]>([]);
  const [remoteCatalog, setRemoteCatalog] = useState<BookCatalog>({ version: 1, books: {} });
  const [downloadedBytes, setDownloadedBytes] = useState(0);
  const searchInput = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<{ adventure: Adventure; builtIn: boolean } | 'new'>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const adventures = useMemo(
    () => [
      ...builtIn.map((entry) => {
        if (!remote) return entry;
        const edition = remoteEditionOfBundledBook(entry, remoteCatalog.books[entry.manifest.id] ?? []);
        return edition ? remote.entry(edition) : entry;
      }),
      ...(remote ? releasedBooks(remoteCatalog).filter(({ manifest }) => !bundledIds.has(manifest.id)).map(remote.entry) : []),
      ...imported
        .filter((entry) => !builtIn.some((built) => built.manifest.id === entry.manifest.id))
        .map(importedCatalogEntry),
    ],
    [imported, remoteCatalog],
  );
  const progressEntries = useMemo(() => {
    if (!androidBuild) return adventures;
    const entries = [
      ...adventures,
      ...builtIn,
      ...archived.map(archivedBookEntry),
      ...(remote ? Object.values(remoteCatalog.books).flat()
        .filter(({ minEngineVersion }) => minEngineVersion <= bookEngineVersion)
        .map(remote.entry) : []),
    ];
    const seen = new Set<string>();
    return entries.filter(({ manifest, version }) => {
      const key = manifest.id + ':' + (version ?? '');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [adventures, archived, remoteCatalog]);
  const adventure = active?.adventure;
  const activeEntry = active?.entry ?? (adventure && adventures.find(({ manifest }) => manifest.id === adventure.manifest.id));
  const content = useMemo(
    () => adventure && localizedContent(adventure, locale),
    [adventure, locale],
  );
  const repo = useMemo(() => active && adventureSaves(active.adventure.manifest.id, playerStorage, active.entry?.version), [active]);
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
    setActive(undefined);
    setBookDetails(undefined);
    setEditing(undefined);
    setNotice('');
    setError('');
  }
  useEffect(() => {
    if (!androidBuild) return;

    function handleBack() {
      const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
      const dialog = dialogs[dialogs.length - 1];
      if (dialog) {
        dialog.close();
      } else if (settingsOpen) {
        setSettingsOpen(false);
        settingsButton.current?.focus();
      } else if (bookDetails) {
        if (!busy) {
          setBookDetails(undefined);
          setError('');
        }
      } else if (adventure) {
        const back = document.querySelector<HTMLButtonElement>('button[data-android-back]');
        if (back) back.click();
        else setActive(undefined);
      } else if (section === 'shelf' && searchOpen) {
        setSearchOpen(false);
        setSearch('');
      } else if (section === 'shelf' && genresOpen) {
        setGenresOpen(false);
      } else if (section === 'resume' || section === 'characters') {
        setSection('shelf');
      }
    }

    window.addEventListener('kalandpolc:android-back', handleBack);
    return () => window.removeEventListener('kalandpolc:android-back', handleBack);
  }, [adventure, bookDetails, busy, genresOpen, searchOpen, section, settingsOpen]);

  useEffect(() => {
    let active = true;
    const readStoredCatalog = async () => {
      if (!remote || !catalogUrl) return;
      const background = await readAndroidBookCatalog(catalogUrl);
      const stored = await remote.readCatalog(background).catch(() => undefined);
      if (active && stored) setRemoteCatalog(stored);
    };
    const resumeCatalog = () => {
      if (document.visibilityState === 'visible') void readStoredCatalog();
    };
    document.addEventListener('visibilitychange', resumeCatalog);
    void Promise.resolve()
      .then(async () => {
        migrateSilentSignalSaves();
        if (androidBuild) {
          for (const { manifest, version } of builtIn) {
            if (version) migrateBundledBookSaves(manifest.id, version);
          }
          const copies = await remoteBookStorage.archived().catch(() => []);
          if (active) setArchived(copies);
        }
        if (remote) {
          await readStoredCatalog();
          void remote.refreshCatalog().then((catalog) => {
            if (active) setRemoteCatalog(catalog);
          }).catch(() => undefined);
        }
        return androidBuild ? [] : listImportedAdventures();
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
      document.removeEventListener('visibilitychange', resumeCatalog);
    };
  }, []);
  useEffect(() => {
    if (active || !ready) return;
    let current = true;
    void Promise.all(progressEntries.map(adventureProgress)).then((progress) => {
      if (!current) return;
      setSaved(progress);
      setSection((selected) =>
        selected ?? (startupView === 'automatic'
          ? (progress.some(({ unfinished }) => unfinished) ? 'resume' : 'shelf')
          : startupView),
      );
    });
    return () => { current = false; };
  }, [active, progressEntries, ready, backupRevision, startupView]);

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

  async function preserveBundledSaves() {
    for (const entry of builtIn) {
      if (!entry.version) continue;
      const slots = await adventureSaves(entry.manifest.id, playerStorage, entry.version).listSlots();
      if (slots.some(({ status }) => status !== 'empty')) {
        await archiveBundledBook(entry, await entry.load());
      }
    }
  }

  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);

  async function openAdventure(entry: CatalogEntry, action: 'play' | 'edit', slot?: SlotId) {
    setBusy(true);
    setError('');
    try {
      if (androidBuild && action === 'play' && !slot && !bookDetails && !entry.builtIn
        && entry.offlineAvailable && !(await entry.offlineAvailable().catch(() => false))) {
        setBookDetails(entry);
        return;
      }
      setDownloadedBytes(0);
      const adventure = await (bookDetails === entry && entry.download
        ? entry.download(setDownloadedBytes)
        : entry.load());
      if (action === 'play') {
        if (androidBuild && entry.builtIn) {
          // A storage error must not prevent playing the copy already inside the APK.
          await archiveBundledBook(entry, adventure).catch(() => undefined);
        }
        setSettingsOpen(false);
        setJournalOpen(false);
        setBookDetails(undefined);
        setActive({ adventure, slot, entry });
      } else setEditing({ adventure, builtIn: entry.builtIn });
    } catch (err) {
      setError(bookDetails
        ? (isHu ? 'A könyv letöltése nem sikerült. Próbáld újra.' : 'The book could not be downloaded. Try again.')
        : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Language.Provider value={locale}>
      <div className="platform comic-platform" data-reading-style={readingStyle} data-reading-size={readingSize}>
        <nav className="platform-nav" aria-label={isHu ? 'Fő navigáció' : 'Main navigation'}>
          {([
            ['shelf', 'book', shelfLabel],
            ['resume', 'play', resumeLabel],
          ] as const).map(([key, icon, label]) => (
            <button
              key={key}
              type="button"
              aria-current={!settingsOpen && section === key ? 'page' : undefined}
              disabled={busy}
              onClick={() => navigate(key)}
            >
              <ComicIcon name={icon} />
              <span>{label}</span>
            </button>
          ))}
          <button
            ref={settingsButton}
            type="button"
            aria-expanded={settingsOpen}
            disabled={busy}
            onClick={() => setSettingsOpen(!settingsOpen)}
          >
            <ComicIcon name="settings" />
            <span>{settingsLabel}</span>
          </button>
        </nav>
        {section === undefined && (
          <p className="app-shell" role="status">{isHu ? 'Kalandpolc betöltése…' : 'Loading Adventure Shelf…'}</p>
        )}
        <section className="comic-settings" aria-label={settingsLabel} hidden={!settingsOpen}>
          <AndroidUpdates visible={settingsOpen} preserveSaves={preserveBundledSaves} />
          {settingsOpen && <>
            <header className="comic-settings__header">
              <h2>{settingsLabel}</h2>
              <button
                type="button"
                className="comic-icon-button"
                aria-label={isHu ? 'Beállítások bezárása' : 'Close settings'}
                onClick={() => {
                  setSettingsOpen(false);
                  settingsButton.current?.focus();
                }}
              >
                ×
              </button>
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
              {isHu ? 'Polc elrendezése' : 'Shelf layout'}
              <select value={shelfLayout} onChange={(event) => {
                const layout = readShelfLayout(event.target.value);
                playerStorage.setItem(shelfLayoutKey, layout);
                setShelfLayout(layout);
              }}>
                {Object.entries(shelfLayouts).map(([value, label]) => (
                  <option key={value} value={value}>{label[locale]}</option>
                ))}
              </select>
            </label>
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
            {!androidBuild && <BackupPanel ids={adventures.map((entry) => entry.manifest.id)} onRestore={(profiles) => {
              setLibrary(profiles);
              setBackupRevision((revision) => revision + 1);
            }} />}
            <button type="button" className="btn btn--secondary" onClick={() => navigate('characters')}>
              {isHu ? 'Karakterek' : 'Characters'}
            </button>
            {!androidBuild && <button type="button" className="btn btn--secondary" onClick={() => navigate('studio')}>
              {isHu ? 'Történetszerkesztő' : 'Story editor'}
            </button>}
            <button
              type="button"
              className="btn btn--secondary"
              aria-haspopup="dialog"
              onClick={() => setHelpView('general')}
            >
              {isHu ? 'Súgó' : 'Help'}
            </button>
          </>}
        </section>
        {welcomeOpen && (
          <WelcomeDialog
            onClose={() => setWelcomeOpen(false)}
            onHelp={() => {
              setWelcomeOpen(false);
              setHelpView('install');
            }}
          />
        )}
        {helpView && (
          <HelpGuide showInstallation={helpView === 'install'} onClose={() => setHelpView(undefined)} />
        )}
        {temporaryStorage && (
          <p role="status" className="app-shell player-storage-notice">
            {isHu
              ? 'A böngésző nem tud minden játékadatot tartósan menteni. Az átmeneti adatok az oldal bezárásakor vagy újratöltésekor elveszhetnek.'
              : 'The browser cannot persist all player data. Temporary data may be lost when you close or reload the page.'}
          </p>
        )}
        {adventure && content && repo && (
          <App
            key={adventure.manifest.id}
            content={content}
            manifest={adventure.manifest}
            saveRepository={repo}
            initialSlot={active?.slot}
            portableHero={portableHero}
            onLibrary={() => navigate('shelf')}
            bookCover={activeEntry && <BookArt key={activeEntry.version ?? activeEntry.manifest.id} entry={activeEntry} title={localizedLabel(activeEntry.manifest.title, locale)} />}
            bookActions={activeEntry && <OfflineBook entry={activeEntry} />}
            journalOpen={journalOpen}
            onJournalChange={setJournalOpen}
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
        {!adventure && !androidBuild && section === 'studio' && editing && (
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
              adventures={adventures}
              onChange={(next) => {
                writeProfiles(next);
                setLibrary(next);
              }}
            />
          </div>
        )}
        {!adventure && section === 'resume' && (
          <main className="app-shell comic-resume">
            <header className="comic-resume__heading">
              <h1>{resumeLabel}</h1>
            </header>
            {busy && <p role="status">{isHu ? 'Kaland betöltése…' : 'Loading adventure…'}</p>}
            {error && <p role="alert" className="error-text">{error}</p>}
            {ongoing.length > 0 ? (
              <div className="comic-resume__grid" data-count={Math.min(ongoing.length, 3)}>
                {ongoing.map(({ entry, save }) => {
                  const title = localizedLabel(entry.manifest.title, locale);
                  return (
                    <article className="comic-resume__cover" key={entry.version ?? entry.manifest.id}>
                      <BookArt entry={entry} title={title} />
                      <div className="comic-resume__caption">
                        <h2>{title}</h2>
                        <OfflineBook entry={entry} statusOnly />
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
        {bookDetails && (
          <div className="app-shell comic-adventure">
            <BookDetails
              manifest={bookDetails.manifest}
              title={localizedLabel(bookDetails.manifest.title, locale)}
              cover={<BookArt entry={bookDetails} title={localizedLabel(bookDetails.manifest.title, locale)} />}
            >
              {bookDetails.downloadBytes !== undefined && (
                <p className="muted">{isHu ? 'Letöltés mérete' : 'Download size'} · {new Intl.NumberFormat(locale, { style: 'unit', unit: 'megabyte', maximumFractionDigits: 1 }).format(bookDetails.downloadBytes / 1_000_000)}</p>
              )}
              {busy && (
                <div role="status" className="book-details__progress">
                  <span>{bookDetails.downloadBytes && downloadedBytes >= bookDetails.downloadBytes
                    ? (isHu ? 'Könyv ellenőrzése…' : 'Verifying book…')
                    : (isHu ? 'Könyv letöltése…' : 'Downloading book…')}</span>
                  <progress aria-label={isHu ? 'Letöltés állapota' : 'Download progress'} value={downloadedBytes} max={bookDetails.downloadBytes} />
                </div>
              )}
              {error && <p role="alert" className="error-text">{error}</p>}
              <div className="menu-screen__actions">
                <button type="button" className="btn btn--primary" disabled={busy}
                  onClick={() => void openAdventure(bookDetails, 'play')}>
                  {isHu ? 'Letöltés' : 'Download'}
                </button>
                <button type="button" className="btn btn--secondary" disabled={busy}
                  onClick={() => navigate('shelf')}>
                  {isHu ? 'Vissza a Kalandpolcra' : 'Back to Adventure Shelf'}
                </button>
              </div>
            </BookDetails>
          </div>
        )}
        {!adventure && !bookDetails && section === 'shelf' && (
          <main className="app-shell bookshelf">
            <div className="bookshelf-heading">
              <div className="bookshelf-toolbar">
                <h1>
                  <ComicIcon name="book" />
                  <span>{shelfLabel}</span>
                </h1>
                <div className="bookshelf-tools">
                  <button
                    type="button"
                    className="btn btn--secondary"
                    aria-label={isHu ? 'Műfaj' : 'Genre'}
                    aria-expanded={genresOpen}
                    aria-pressed={genre ? true : undefined}
                    onClick={() => setGenresOpen(!genresOpen)}
                  >
                    <ComicIcon name="filter" />
                    <span>{isHu ? 'Műfaj' : 'Genre'}</span>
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
                  <input ref={searchInput} type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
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
            {ready && visibleAdventures.length > 0 && (
              <Bookshelf
                key={shelfLayout === 'carousel'
                  ? JSON.stringify(visibleAdventures.map(({ manifest }) => manifest.id))
                  : shelfLayout}
                entries={visibleAdventures}
                layout={shelfLayout}
                onPlay={(entry) => {
                  if (!busy) void openAdventure(entry, 'play');
                }}
              />
            )}
            {ready && !visibleAdventures.length && (
              <p>{isHu ? 'Nincs találat.' : 'No adventures found.'}</p>
            )}
          </main>
        )}
        {!adventure && !androidBuild && section === 'studio' && !editing && (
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
