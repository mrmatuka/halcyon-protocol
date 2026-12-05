import { androidBuild } from './environment';
import { playerStorage } from '../persistence/playerStorage';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react';
import { BookArt } from './BookArt';
import { readShelfLayout, shelfLayoutKey } from './shelfLayouts';
import { OfflineBook } from './OfflineBook';
import { App } from '../ui/App';
import { ComicIcon } from '../ui/components/ComicIcon';
import { readDiscoveries } from './discoveries';
import { useAndroidBack } from './useAndroidBack';
import { useBrowserBack } from './useBrowserBack';
import {
  readReadingSize,
  bookPalettes,
  readReadingStyle,
  readStartupView,
  readingSizeKey,
} from './settingsPreferences';
import {
  adaptProfile,
  assignedProfile,
  readProfiles,
  writeProfiles,
  type Profiles,
} from './profiles';
import { type SlotId } from '../persistence/saveRepository';
import { localizedContent, localizedLabel, type Adventure, type Locale } from './adventure';
import type { CatalogEntry } from './catalog';
import { bookTypes, type BookType } from './bookRelease';
import { archiveBundledBook } from './bundledBooks';
import { WelcomeDialog } from './WelcomeDialog';
import { useAdventureProgress, type AdventureProgress } from './useAdventureProgress';
import { builtIn, useCatalog } from './useCatalog';
import { BookDetailsScreen } from './screens/BookDetailsScreen';
import { portraitUrl } from './portraits';
import { ResumeScreen, type ResumePreview, type ResumeSave } from './screens/ResumeScreen';
import { ShelfScreen } from './screens/ShelfScreen';
import { StudioScreen } from './screens/StudioScreen';
import { brandName } from './brand';
import { Language } from './language';
import { importAdventure, saveImportedAdventure } from './packages';
import { adventureSaves } from './saves';
import comicShore from './comic-shore.webp';
import './platform.css';
import './comic.css';
import { GamePaletteContext } from '../ui/gameTheme';

const AndroidUpdates = lazy(() =>
  import('./AndroidUpdates').then((m) => ({ default: m.AndroidUpdates })),
);
const BackupPanel = lazy(() => import('./BackupPanel').then((m) => ({ default: m.BackupPanel })));
const ProfileLibrary = lazy(() =>
  import('./ProfileLibrary').then((m) => ({ default: m.ProfileLibrary })),
);
const SettingsPage = lazy(() =>
  import('./SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const AdventureEditor = lazy(() =>
  import('./AdventureEditor').then((m) => ({ default: m.AdventureEditor })),
);
const CombinedGame = lazy(() =>
  import('../ui/explore/CombinedGame').then((m) => ({ default: m.CombinedGame })),
);
const HelpGuide = lazy(() => import('./HelpGuide').then((m) => ({ default: m.HelpGuide })));

type ActiveAdventure = { adventure: Adventure; slot?: SlotId; entry?: CatalogEntry };
const localeKey = 'kalandjatek:locale';

type Section = 'shelf' | 'resume' | 'characters' | 'studio';

async function loadResumePreview(
  entry: CatalogEntry,
  save: ResumeSave,
): Promise<ResumePreview | undefined> {
  // Only books already on the device: opening the Continue tab must never start a download.
  if (!entry.builtIn && !(await entry.offlineAvailable?.().catch(() => false))) return undefined;
  const book = await entry.load();
  const nodeId = save.nodeId;
  const image = nodeId ? book.illustrations[nodeId] : undefined;
  const hero = book.content.heroes.find((candidate) => candidate.id === save.heroId);
  const portrait = save.customPortrait ?? hero?.portrait;
  const step = save.lastStep;
  const choice = step
    ? book.content.story.nodes.find(
        (node) => node.id === step.before.nodeId && node.kind === 'scene',
      )
    : undefined;
  const choiceText =
    choice && choice.kind === 'scene'
      ? choice.choices.find((candidate) => candidate.id === step?.choiceId)?.text
      : undefined;
  return {
    imageUrl: image ? book.images[image.path] : undefined,
    imageAlt: image?.alt,
    portraitUrl: portraitUrl(portrait),
    lastChoice: choiceText,
  };
}

/** Az akcentusszínű gombok felirata: világos akcentusra a sötét, sötétre a világos palettaszín. */
function onColor(accent: string, palette: { background: string; text: string }) {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [dark, light] =
    luminance(palette.background) < luminance(palette.text)
      ? [palette.background, palette.text]
      : [palette.text, palette.background];
  return luminance(accent) > 0.45 ? dark : light;
}

export function Platform() {
  const [locale, setLocale] = useState<Locale>(() =>
    playerStorage.getItem(localeKey) === 'en' ? 'en' : 'hu',
  );
  const [section, setSection] = useState<Section>();
  const [startupView, setStartupView] = useState(readStartupView);
  const [shelfLayout, setShelfLayout] = useState(() =>
    readShelfLayout(playerStorage.getItem(shelfLayoutKey)),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shelfLayoutPickerOpen, setShelfLayoutPickerOpen] = useState(false);
  const previousScroll = useRef(0);
  const returnFromSettings = useRef(false);
  const [welcomeOpen, setWelcomeOpen] = useState(() => playerStorage.getItem(localeKey) === null);
  const [helpView, setHelpView] = useState<'general' | 'install'>();
  const [journalOpen, setJournalOpen] = useState(false);
  const [genresOpen, setGenresOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState('');
  const [bookType, setBookType] = useState<BookType | ''>('');
  const [backupRevision, setBackupRevision] = useState(0);
  const [readingStyle, setReadingStyle] =
    useState<ReturnType<typeof readReadingStyle>>(readReadingStyle);
  const [readingSize, setReadingSize] =
    useState<ReturnType<typeof readReadingSize>>(readReadingSize);
  const [library, setLibrary] = useState<Profiles>(() => {
    try {
      return readProfiles();
    } catch {
      return { version: 1, profiles: [], defaultId: null, assignments: {} };
    }
  });
  const [active, setActive] = useState<ActiveAdventure>();
  const [bookDetails, setBookDetails] = useState<CatalogEntry>();
  const [downloadedBytes, setDownloadedBytes] = useState(0);
  const searchInput = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<{ adventure: Adventure; builtIn: boolean } | 'new'>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { adventures, progressEntries, ready, editorStorageError, setImported } = useCatalog();
  const onProgressLoaded = useCallback(
    (progress: AdventureProgress[]) =>
      setSection(
        (selected) =>
          selected ??
          (startupView === 'automatic'
            ? progress.some(({ unfinished }) => unfinished)
              ? 'resume'
              : 'shelf'
            : startupView),
      ),
    [startupView],
  );
  const saved = useAdventureProgress(
    !active && ready,
    progressEntries,
    backupRevision,
    onProgressLoaded,
  );
  const adventure = active?.adventure;
  const activeEntry =
    active?.entry ??
    (adventure && adventures.find(({ manifest }) => manifest.id === adventure.manifest.id));
  const content = useMemo(
    () => adventure && localizedContent(adventure, locale),
    [adventure, locale],
  );
  const repo = useMemo(
    () =>
      active && adventureSaves(active.adventure.manifest.id, playerStorage, active.entry?.version),
    [active],
  );
  const isHu = locale === 'hu';
  const genres = [
    ...new Map(adventures.map(({ manifest }) => [manifest.genre.hu, manifest.genre])).values(),
  ];
  const presentTypes = bookTypes.filter((type) =>
    adventures.some((entry) => (entry.bookType ?? 'story') === type),
  );
  const spotlight =
    adventures.find(({ manifest }) => manifest.id === 'lantern-keeper') ?? adventures[0];
  const ongoing = saved
    .flatMap(({ entry, unfinished }) => (unfinished ? [{ entry, save: unfinished }] : []))
    .sort((a, b) => b.save.savedAt.localeCompare(a.save.savedAt));
  const ongoingIds = new Set(ongoing.map(({ entry }) => entry.manifest.id));
  // For an empty Continue tab: the shortest built-in book that has not been started or finished.
  const suggestion = adventures
    .filter(
      (entry) =>
        entry.builtIn &&
        !ongoingIds.has(entry.manifest.id) &&
        readDiscoveries(entry.manifest.id).length === 0,
    )
    .sort((a, b) => a.manifest.minutes - b.manifest.minutes)[0];
  const shelfLabel = brandName[locale];
  const resumeLabel = isHu ? 'Folytatás' : 'Continue';
  const settingsLabel = isHu ? 'Beállítások' : 'Settings';
  const normalizedSearch = search.trim().toLocaleLowerCase(locale);
  const visibleAdventures = [...adventures]
    .sort((a, b) => Number(b === spotlight) - Number(a === spotlight))
    .filter(
      ({ manifest, bookType: type = 'story' }) =>
        (!bookType || type === bookType) &&
        (!genre || manifest.genre.hu === genre) &&
        (!normalizedSearch ||
          [manifest.title, manifest.genre].some((label) =>
            localizedLabel(label, locale).toLocaleLowerCase(locale).includes(normalizedSearch),
          )),
    );
  const temporaryStorage = useSyncExternalStore(playerStorage.subscribe, playerStorage.isTemporary);
  const profile = adventure && assignedProfile(library, adventure.manifest.id);
  const portableHero = useMemo(
    () =>
      profile && adventure && content
        ? adaptProfile(profile, adventure.manifest, content, locale)
        : undefined,
    [profile, adventure, content, locale],
  );

  // Játékmód: nyitott könyv közben az alsó navigáció lecsúszik, a könyv kitölti a képernyőt.
  const immersive = Boolean(active) && !settingsOpen && !editing;

  function openSettings() {
    if (settingsOpen) return;
    previousScroll.current = window.scrollY;
    setSettingsOpen(true);
  }

  function closeSettings() {
    returnFromSettings.current = true;
    setSettingsOpen(false);
  }

  function showHelp() {
    setHelpView('general');
  }

  function navigate(next: Section) {
    setSection(next);
    setShelfLayoutPickerOpen(false);
    setSettingsOpen(false);
    setGenresOpen(false);
    setJournalOpen(false);
    setActive(undefined);
    setBookDetails(undefined);
    setEditing(undefined);
    setNotice('');
    setError('');
  }
  useBrowserBack(
    Number(Boolean(adventure)) +
      Number(Boolean(bookDetails)) +
      Number(settingsOpen) +
      Number(section !== undefined && section !== 'shelf'),
  );
  useAndroidBack({
    adventure: Boolean(adventure),
    bookDetails: Boolean(bookDetails),
    busy,
    genresOpen,
    searchOpen,
    section,
    settingsOpen,
    shelfLayoutPickerOpen,
    closeSettings,
    closeShelfLayoutPicker: () => setShelfLayoutPickerOpen(false),
    closeBookDetails: () => {
      setBookDetails(undefined);
      setError('');
    },
    leaveAdventure: () => setActive(undefined),
    closeSearch: () => {
      setSearchOpen(false);
      setSearch('');
    },
    closeGenres: () => setGenresOpen(false),
    goToShelf: () => setSection('shelf'),
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [section, adventure, journalOpen]);

  useEffect(() => {
    if (settingsOpen) window.scrollTo(0, 0);
    else if (returnFromSettings.current) {
      returnFromSettings.current = false;
      window.scrollTo(0, previousScroll.current);
    } else window.scrollTo(0, 0);
  }, [settingsOpen]);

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
      const slots = await adventureSaves(
        entry.manifest.id,
        playerStorage,
        entry.version,
      ).listSlots();
      if (slots.some(({ status }) => status !== 'empty')) {
        await archiveBundledBook(entry, await entry.load());
      }
    }
  }

  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);

  async function importZip(file: File) {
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
        isHu ? 'A kaland bekerült a helyi könyvtárba.' : 'Adventure added to your local library.',
      );
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  async function openAdventure(entry: CatalogEntry, action: 'play' | 'edit', slot?: SlotId) {
    setBusy(true);
    setError('');
    try {
      if (
        androidBuild &&
        action === 'play' &&
        !slot &&
        !bookDetails &&
        !entry.builtIn &&
        entry.offlineAvailable &&
        !(await entry.offlineAvailable().catch(() => false))
      ) {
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
      } else if (adventure.combined) {
        setError(
          isHu
            ? 'A fejezetes könyvet a Stúdió még nem tudja szerkeszteni.'
            : 'The Studio cannot edit multi-chapter books yet.',
        );
      } else setEditing({ adventure, builtIn: entry.builtIn });
    } catch (err) {
      setError(
        bookDetails
          ? isHu
            ? 'A könyv letöltése nem sikerült. Próbáld újra.'
            : 'The book could not be downloaded. Try again.'
          : String(err),
      );
    } finally {
      setBusy(false);
    }
  }

  // Közös arculatnál a főmenü (polc, Folytatás, Beállítások, alsó sáv) is ezt a palettát kapja.
  const sharedPalette = readingStyle === 'standard' ? undefined : bookPalettes[readingStyle].theme;

  return (
    <Language.Provider value={locale}>
      <GamePaletteContext.Provider value={sharedPalette}>
        <div
          className="platform comic-platform"
          data-immersive={immersive || undefined}
          data-busy={busy || undefined}
          data-reading-style={readingStyle}
          data-reading-size={readingSize}
          data-shared-palette={sharedPalette ? '' : undefined}
          style={
            sharedPalette
              ? ({
                  '--pal-bg': sharedPalette.background,
                  '--pal-surface': sharedPalette.surface,
                  '--pal-accent': sharedPalette.accent,
                  '--pal-text': sharedPalette.text,
                  '--pal-on-accent': onColor(sharedPalette.accent, sharedPalette),
                } as CSSProperties)
              : undefined
          }
        >
          <nav className="platform-nav" aria-label={isHu ? 'Fő navigáció' : 'Main navigation'}>
            {(
              [
                ['shelf', 'book', shelfLabel],
                ['resume', 'play', resumeLabel],
              ] as const
            ).map(([key, icon, label]) => (
              <button
                key={key}
                type="button"
                aria-current={!settingsOpen && section === key ? 'page' : undefined}
                aria-describedby={
                  key === 'resume' && ongoing.length > 0 ? 'resume-count' : undefined
                }
                disabled={busy}
                onClick={() => navigate(key)}
              >
                <ComicIcon name={icon} />
                <span>{label}</span>
                {key === 'resume' && ongoing.length > 0 && (
                  <span className="platform-nav__badge" aria-hidden="true">
                    {ongoing.length}
                  </span>
                )}
              </button>
            ))}
            <button
              type="button"
              aria-current={settingsOpen ? 'page' : undefined}
              disabled={busy}
              onClick={openSettings}
            >
              <ComicIcon name="settings" />
              <span>{settingsLabel}</span>
            </button>
          </nav>
          {ongoing.length > 0 && (
            <span id="resume-count" className="visually-hidden">
              {isHu
                ? `${ongoing.length} félbehagyott kaland`
                : `${ongoing.length} adventure${ongoing.length === 1 ? '' : 's'} in progress`}
            </span>
          )}
          {section === undefined && (
            <p className="app-shell" role="status">
              {isHu ? 'Kalandpolc betöltése…' : 'Loading Adventure Shelf…'}
            </p>
          )}
          <Suspense fallback={null}>
            <SettingsPage
              visible={settingsOpen}
              startupView={startupView}
              onStartupView={setStartupView}
              shelfLayout={shelfLayout}
              onShelfLayout={setShelfLayout}
              shelfLayoutPickerOpen={shelfLayoutPickerOpen}
              onOpenShelfLayout={() => setShelfLayoutPickerOpen(true)}
              onCloseShelfLayout={() => setShelfLayoutPickerOpen(false)}
              onLocale={setLocale}
              readingStyle={readingStyle}
              onReadingStyle={setReadingStyle}
              readingSize={readingSize}
              onReadingSize={setReadingSize}
              onCharacters={() => navigate('characters')}
              onStudio={() => navigate('studio')}
              onReturn={adventure || bookDetails ? closeSettings : undefined}
              returningToBook={!!bookDetails}
              onHelp={showHelp}
              backup={
                <BackupPanel
                  ids={adventures.map(({ manifest }) => manifest.id)}
                  onRestore={(profiles) => {
                    setLibrary(profiles);
                    setBackupRevision((revision) => revision + 1);
                  }}
                />
              }
              updates={
                <AndroidUpdates visible={settingsOpen} preserveSaves={preserveBundledSaves} />
              }
            />
          </Suspense>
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
            <Suspense fallback={null}>
              <HelpGuide
                showInstallation={helpView === 'install'}
                onClose={() => setHelpView(undefined)}
              />
            </Suspense>
          )}
          {temporaryStorage && (
            <p role="status" className="app-shell player-storage-notice">
              {isHu
                ? 'A böngésző nem tud minden játékadatot tartósan menteni. Az átmeneti adatok az oldal bezárásakor vagy újratöltésekor elveszhetnek.'
                : 'The browser cannot persist all player data. Temporary data may be lost when you close or reload the page.'}
            </p>
          )}
          {/* Keep the current adventure or editor mounted while Settings is selected. */}
          <div hidden={settingsOpen}>
            {adventure && content && repo && adventure.combined && (
              <Suspense fallback={null}>
                <CombinedGame
                  key={adventure.manifest.id}
                  adventure={adventure}
                  locale={locale}
                  storage={playerStorage}
                  portableHero={portableHero}
                  onLibrary={() => navigate('shelf')}
                  onSettings={openSettings}
                  bookCover={
                    activeEntry && (
                      <BookArt
                        key={activeEntry.version ?? activeEntry.manifest.id}
                        entry={activeEntry}
                        title={localizedLabel(activeEntry.manifest.title, locale)}
                      />
                    )
                  }
                  bookActions={activeEntry && <OfflineBook entry={activeEntry} />}
                />
              </Suspense>
            )}
            {adventure && content && repo && !adventure.combined && (
              <App
                key={adventure.manifest.id}
                content={content}
                manifest={adventure.manifest}
                saveRepository={repo}
                initialSlot={active?.slot}
                portableHero={portableHero}
                onLibrary={() => navigate('shelf')}
                onSettings={openSettings}
                bookCover={
                  activeEntry && (
                    <BookArt
                      key={activeEntry.version ?? activeEntry.manifest.id}
                      entry={activeEntry}
                      title={localizedLabel(activeEntry.manifest.title, locale)}
                    />
                  )
                }
                bookActions={activeEntry && <OfflineBook entry={activeEntry} />}
                journalOpen={journalOpen}
                onJournalChange={setJournalOpen}
                readingSize={readingSize}
                onReadingSize={(size) => {
                  playerStorage.setItem(readingSizeKey, size);
                  setReadingSize(readReadingSize());
                }}
                resolveIllustration={(nodeId) => {
                  const image = adventure.illustrations[nodeId];
                  if (
                    !image &&
                    adventure.manifest.id === 'lantern-keeper' &&
                    nodeId === content.story.startNodeId
                  ) {
                    return {
                      url: comicShore,
                      alt: isHu
                        ? 'Lámpás a ködös mólón, a távolban világítótoronnyal.'
                        : 'A lantern on the misty pier with a lighthouse in the distance.',
                    };
                  }
                  return (
                    image && {
                      url: adventure.images[image.path],
                      focus: image.focus,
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
              <Suspense fallback={null}>
                <AdventureEditor
                  key={editing === 'new' ? 'new' : editing.adventure.manifest.id}
                  adventure={editing === 'new' ? undefined : editing.adventure}
                  isBuiltIn={editing !== 'new' && editing.builtIn}
                  onSave={storeAdventure}
                  onClose={() => setEditing(undefined)}
                />
              </Suspense>
            )}
            {!adventure && section === 'characters' && (
              <div className="comic-library-journal">
                <Suspense fallback={null}>
                  <ProfileLibrary
                    library={library}
                    adventures={adventures}
                    onChange={(next) => {
                      writeProfiles(next);
                      setLibrary(next);
                    }}
                  />
                </Suspense>
              </div>
            )}
            {!adventure && section === 'resume' && (
              <ResumeScreen
                locale={locale}
                ongoing={ongoing}
                busy={busy}
                error={error}
                onHelp={showHelp}
                loadPreview={loadResumePreview}
                onContinue={(entry, slot) => void openAdventure(entry, 'play', slot)}
                onBrowse={() => navigate('shelf')}
                suggestion={suggestion}
                onStart={(entry) => void openAdventure(entry, 'play')}
              />
            )}
            {bookDetails && (
              <BookDetailsScreen
                locale={locale}
                entry={bookDetails}
                busy={busy}
                error={error}
                downloadedBytes={downloadedBytes}
                onDownload={() => void openAdventure(bookDetails, 'play')}
                onBack={() => navigate('shelf')}
              />
            )}
            {!adventure && !bookDetails && section === 'shelf' && (
              <ShelfScreen
                locale={locale}
                genres={genres}
                genre={genre}
                onGenre={setGenre}
                bookTypes={presentTypes}
                bookType={bookType}
                onBookType={setBookType}
                genresOpen={genresOpen}
                onGenresOpen={setGenresOpen}
                searchOpen={searchOpen}
                onSearchOpen={setSearchOpen}
                search={search}
                onSearch={setSearch}
                searchInput={searchInput}
                busy={busy}
                error={error}
                ready={ready}
                visibleAdventures={visibleAdventures}
                shelfLayout={shelfLayout}
                onHelp={showHelp}
                ongoingIds={ongoingIds}
                onPlay={(entry) => void openAdventure(entry, 'play')}
              />
            )}
            {!adventure && !androidBuild && section === 'studio' && !editing && (
              <StudioScreen
                locale={locale}
                adventures={adventures}
                ready={ready}
                busy={busy}
                notice={notice}
                error={error}
                editorStorageError={editorStorageError}
                onCreate={() => setEditing('new')}
                onEdit={(entry) => void openAdventure(entry, 'edit')}
                onImportZip={(file) => void importZip(file)}
              />
            )}
          </div>
        </div>
      </GamePaletteContext.Provider>
    </Language.Provider>
  );
}
