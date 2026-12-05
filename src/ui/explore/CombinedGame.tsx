import { useMemo, useState, type ReactNode } from 'react';
import { GameToolbar } from '../components/GameToolbar';
import { SaveLoadModal } from '../components/SaveLoadModal';
import { slotLabel } from '../labels';
import { HeroSelectScreen, type HeroOption } from '../screens/HeroSelectScreen';
import { BookDetails } from '../../platform/BookDetails';
import { registerBuiltinEngines } from '../../engine/host/engines';
import { startBook, type HostState } from '../../engine/host/host';
import { initialBookCore, loadBook } from '../../engine/host/loadBook';
import type { Adventure } from '../../platform/adventure';
import { localizedLabel } from '../../platform/adventure';
import type { KeyValueStorage } from '../../persistence/playerStorage';
import type { Hero } from '../../engine/schema';
import { CombinedProgress } from './CombinedProgress';
import { ExplorationPlayer } from './ExplorationPlayer';
import '../game-skin.css';
import { themeStyle, useBookTheme, useGamePageBackground } from '../gameTheme';
import {
  COMBINED_SLOTS,
  deleteCombinedSave,
  fromSlotId,
  heroNameOf,
  listCombinedSlots,
  describeCombinedSave,
  readCombinedSave,
  writeCombinedSave,
} from './combinedSaves';

const newSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0];

interface Props {
  adventure: Adventure;
  locale: 'hu' | 'en';
  storage: KeyValueStorage;
  onLibrary: () => void;
  onSettings?: () => void;
  bookCover?: ReactNode;
  bookActions?: ReactNode;
  /** A profilból a könyvhöz igazított hordozható karakter (saját karakter). */
  portableHero?: Hero;
}

/**
 * Fejezetes (több motoros) könyv lejátszója: a könyvszintű gazdán fut, v2 mentéssel (egy automatikus hely).
 * A csak story könyvek változatlanul a mai `App` útján mennek.
 */
export function CombinedGame({
  adventure,
  locale,
  storage,
  onLibrary,
  onSettings,
  portableHero,
  bookCover,
  bookActions,
}: Props) {
  const loaded = useMemo(() => {
    registerBuiltinEngines();
    return loadBook(adventure.combined!);
  }, [adventure]);
  const bookId = adventure.manifest.id;
  const [host, setHost] = useState<HostState | null>(() =>
    readCombinedSave(storage, adventure.manifest.id, 'auto'),
  );
  const [version, setVersion] = useState(0);
  const saves = useMemo(
    () =>
      COMBINED_SLOTS.flatMap((slot) => {
        const h = readCombinedSave(storage, bookId, slot);
        return h ? [{ slot, host: h, info: describeCombinedSave(loaded.book, h, slot) }] : [];
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [storage, bookId, loaded, version, host],
  );
  const hu = locale === 'hu';
  const begin = (heroId: string, custom?: Hero) =>
    setHost(startBook(loaded.book, initialBookCore(loaded, heroId, custom), newSeed()));
  const heroes = loaded.book.view.heroes;
  const bookTheme = useBookTheme(adventure.manifest.theme);
  useGamePageBackground(bookTheme?.background);
  const [screen, setScreen] = useState<'menu' | 'hero'>('menu');
  const [savesOpen, setSavesOpen] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const openSaves = () => {
    setSaveMessage(null);
    setSavesOpen(true);
  };
  const slotSummaries = useMemo(
    () => listCombinedSlots(storage, loaded.book, bookId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [storage, loaded, bookId, version, host, savesOpen],
  );
  const currentTitle = host ? describeCombinedSave(loaded.book, host, 'auto').title : undefined;
  const hasManualSave = slotSummaries.some((x) => x.slotId !== 'autosave' && x.status === 'ok');
  const [pickedHero, setPickedHero] = useState<string | undefined>(heroes[0]?.id);
  const [pickedCustom, setPickedCustom] = useState(false);
  const heroOptions: HeroOption[] = [
    ...heroes.map((hero) => ({ hero: hero as unknown as Hero, custom: false })),
    ...(portableHero ? [{ hero: portableHero, custom: true }] : []),
  ];
  const selected = pickedCustom
    ? portableHero
    : heroOptions.find((o) => o.hero.id === pickedHero)?.hero;
  const title = localizedLabel(adventure.manifest.title, locale);
  const statLabels = Object.fromEntries(
    Object.entries(adventure.manifest.statLabels).map(([id, label]) => [
      id,
      localizedLabel(label, locale),
    ]),
  );
  const auto = saves.find((x) => x.slot === 'auto');

  return (
    <main className="app-shell game-skin combined-game" style={themeStyle(bookTheme)}>
      {host ? (
        <>
          <GameToolbar
            title={title}
            backLabel={hu ? 'Vissza' : 'Back'}
            onBack={() => {
              setHost(null);
              setScreen('menu');
            }}
            menuLabel={hu ? 'Menü' : 'Menu'}
            menu={[
              { label: hu ? 'Mentések' : 'Saves', onClick: openSaves },
              {
                label: hu ? 'Főmenü' : 'Main menu',
                onClick: () => {
                  setHost(null);
                  setScreen('menu');
                },
              },
              {
                label: hu ? 'Újrakezdés' : 'Restart',
                onClick: () => {
                  deleteCombinedSave(storage, bookId, 'auto');
                  setHost(null);
                  setScreen('hero');
                },
              },
              ...(onSettings
                ? [{ label: hu ? 'Beállítások' : 'Settings', onClick: onSettings }]
                : []),
              {
                label: hu ? 'Vissza a Kalandpolcra' : 'Back to Adventure Shelf',
                onClick: onLibrary,
              },
            ]}
            menuExtra={<CombinedProgress book={loaded.book} host={host} locale={locale} />}
          />
          <ExplorationPlayer
            book={loaded.book}
            host={host}
            locale={locale}
            resolveImage={(path) => adventure.images[path]}
            resolveIllustration={(nodeId) => {
              const image = adventure.illustrations[nodeId];
              const url = image && adventure.images[image.path];
              return image && url ? { url, alt: image.alt, focus: image.focus } : undefined;
            }}
            statLabels={statLabels}
            showLockedChoices={adventure.manifest.showLockedChoices}
            onHost={(next) => {
              writeCombinedSave(storage, bookId, 'auto', next, {
                heroName: heroNameOf(loaded.book, next),
                title: describeCombinedSave(loaded.book, next, 'auto').title ?? '',
              });
              setHost(next);
            }}
          />
        </>
      ) : heroes.length === 0 && !portableHero ? (
        <p>{hu ? 'Ehhez a könyvhöz nincs hős.' : 'This book has no hero.'}</p>
      ) : screen === 'hero' ? (
        <>
          <GameToolbar
            title={title}
            backLabel={hu ? 'Vissza a könyvhöz' : 'Back to the book'}
            onBack={() => setScreen('menu')}
            menuLabel={hu ? 'Menü' : 'Menu'}
            menu={[
              ...(onSettings
                ? [{ label: hu ? 'Beállítások' : 'Settings', onClick: onSettings }]
                : []),
              {
                label: hu ? 'Vissza a Kalandpolcra' : 'Back to Adventure Shelf',
                onClick: onLibrary,
              },
            ]}
          />
          <HeroSelectScreen
            heroOptions={heroOptions}
            selectedHero={selected}
            customSelected={pickedCustom}
            statLabels={statLabels}
            showDifficulty={false}
            difficulty={0}
            seedInput=""
            onSelect={(id) => {
              setPickedCustom(id === undefined);
              if (id) setPickedHero(id);
            }}
            onDifficulty={() => undefined}
            onSeedInput={() => undefined}
            onStart={() => {
              if (!selected) return;
              begin(selected.id, pickedCustom ? portableHero : undefined);
            }}
            onBack={() => setScreen('menu')}
          />
        </>
      ) : (
        <>
          <GameToolbar
            title={title}
            backLabel={hu ? 'Vissza a polcra' : 'Back to the shelf'}
            onBack={onLibrary}
            menuLabel={hu ? 'Menü' : 'Menu'}
            menu={
              onSettings ? [{ label: hu ? 'Beállítások' : 'Settings', onClick: onSettings }] : []
            }
          />
          <BookDetails manifest={adventure.manifest} title={title} cover={bookCover}>
            <div className="menu-screen__actions">
              {auto && (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => setHost(auto.host)}
                >
                  {hu ? 'Folytatás' : 'Continue'}
                  {auto.info.title ? ` – ${auto.info.title}` : ''}
                  {auto.info.ended ? (hu ? ' (befejezett)' : ' (finished)') : ''}
                </button>
              )}
              <button
                type="button"
                className={auto ? 'btn btn--secondary' : 'btn btn--primary'}
                onClick={() => setScreen('hero')}
              >
                {hu ? 'Új játék' : 'New game'}
              </button>
              {hasManualSave && (
                <button type="button" className="btn btn--secondary" onClick={openSaves}>
                  {hu ? 'Betöltés' : 'Load'}
                </button>
              )}
              <button type="button" className="btn btn--secondary" onClick={onLibrary}>
                {hu ? 'Vissza a Kalandpolcra' : 'Back to Adventure Shelf'}
              </button>
            </div>
            {bookActions}
          </BookDetails>
        </>
      )}
      {savesOpen && (
        <SaveLoadModal
          slots={slotSummaries}
          canSave={host !== null}
          message={saveMessage}
          currentTitle={currentTitle}
          onSave={(slotId) => {
            if (!host) return;
            const slot = fromSlotId(slotId);
            const ok = writeCombinedSave(storage, bookId, slot, host, {
              heroName: heroNameOf(loaded.book, host),
              title: currentTitle ?? '',
            });
            setSaveMessage(
              ok
                ? `${hu ? 'Mentve' : 'Saved'}: ${slotLabel(slotId, locale)}`
                : hu
                  ? 'A mentés nem sikerült: nincs elég hely.'
                  : 'Saving failed: not enough space.',
            );
            setVersion((v) => v + 1);
          }}
          onLoad={(slotId) => {
            const loadedHost = readCombinedSave(storage, bookId, fromSlotId(slotId));
            if (!loadedHost) return;
            setSavesOpen(false);
            setHost(loadedHost);
          }}
          onDelete={(slotId) => {
            deleteCombinedSave(storage, bookId, fromSlotId(slotId));
            setVersion((v) => v + 1);
          }}
          onClose={() => setSavesOpen(false)}
        />
      )}
    </main>
  );
}
