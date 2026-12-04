import { useEffect, useMemo, useRef, useState } from 'react';
import { registerBuiltinEngines } from '../../engine/host/engines';
import { startBook, type HostState } from '../../engine/host/host';
import { initialBookCore, loadBook } from '../../engine/host/loadBook';
import type { Adventure } from '../../platform/adventure';
import { localizedLabel } from '../../platform/adventure';
import type { KeyValueStorage } from '../../persistence/playerStorage';
import type { Hero } from '../../engine/schema';
import { CombinedProgress } from './CombinedProgress';
import { ExplorationPlayer } from './ExplorationPlayer';
import {
  COMBINED_SLOTS,
  combinedSaveKey,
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
  /** A profilból a könyvhöz igazított hordozható karakter (saját karakter). */
  portableHero?: Hero;
}

/**
 * Fejezetes (több motoros) könyv lejátszója: a könyvszintű gazdán fut, v2 mentéssel (egy automatikus hely).
 * A csak story könyvek változatlanul a mai `App` útján mennek.
 */
export function CombinedGame({ adventure, locale, storage, onLibrary, portableHero }: Props) {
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
  const menuRef = useRef<HTMLDetailsElement>(null);
  // A nyitott Menü ne takarja a jelenetet: bármilyen koppintás a menün kívül becsukja.
  useEffect(() => {
    const close = (event: PointerEvent) => {
      const menu = menuRef.current;
      if (menu?.open && !menu.contains(event.target as Node)) menu.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  return (
    <main className="app-shell">
      <div className="combined-toolbar">
        <button type="button" className="btn btn--secondary" onClick={onLibrary}>
          {hu ? 'Vissza a polcra' : 'Back to the shelf'}
        </button>
        <h1>{localizedLabel(adventure.manifest.title, locale)}</h1>
        {host && (
          <details className="combined-menu" ref={menuRef}>
            <summary className="btn btn--secondary">{hu ? 'Menü' : 'Menu'}</summary>
            <div
              className="combined-menu__panel"
              onClick={(event) => {
                // Egy menüpont után a menü becsukódik (a Haladás lenyitása nem gomb, az nyitva hagyja).
                if ((event.target as HTMLElement).closest('button') && menuRef.current)
                  menuRef.current.open = false;
              }}
            >
              {(['slot1', 'slot2'] as const).map((slot, i) => (
                <button
                  key={slot}
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => {
                    writeCombinedSave(storage, bookId, slot, host);
                    setVersion((v) => v + 1);
                  }}
                >
                  {hu ? `Mentés ${i + 1}` : `Save ${i + 1}`}
                </button>
              ))}
              <button type="button" className="btn btn--secondary" onClick={() => setHost(null)}>
                {hu ? 'Főmenü' : 'Main menu'}
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => {
                  storage.removeItem(combinedSaveKey(bookId, 'auto'));
                  setHost(null);
                }}
              >
                {hu ? 'Újrakezdés' : 'Restart'}
              </button>
              <CombinedProgress book={loaded.book} host={host} locale={locale} />
            </div>
          </details>
        )}
      </div>
      {host ? (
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
          statLabels={Object.fromEntries(
            Object.entries(adventure.manifest.statLabels).map(([id, label]) => [
              id,
              localizedLabel(label, locale),
            ]),
          )}
          showLockedChoices={adventure.manifest.showLockedChoices}
          onHost={(next) => {
            writeCombinedSave(storage, bookId, 'auto', next);
            setHost(next);
          }}
        />
      ) : heroes.length === 0 && !portableHero ? (
        <p>{hu ? 'Ehhez a könyvhöz nincs hős.' : 'This book has no hero.'}</p>
      ) : (
        <>
          {saves.length > 0 && (
            <section aria-label={hu ? 'Folytatás' : 'Continue'}>
              <h2>{hu ? 'Folytatás' : 'Continue'}</h2>
              <ul>
                {saves.map(({ slot, host: h, info }) => (
                  <li key={slot}>
                    <button type="button" className="btn" onClick={() => setHost(h)}>
                      {slot === 'auto'
                        ? hu
                          ? 'Folytatás'
                          : 'Continue'
                        : hu
                          ? `Betöltés ${slot.slice(-1)}`
                          : `Load ${slot.slice(-1)}`}
                      {info.title ? ` – ${info.title}` : ''}
                      {info.ended ? (hu ? ' (befejezett)' : ' (finished)') : ''}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-label={hu ? 'Hős választása' : 'Choose a hero'}>
            <h2>{hu ? 'Válassz hőst' : 'Choose a hero'}</h2>
            <ul>
              {heroes.map((hero) => (
                <li key={hero.id}>
                  <button type="button" className="btn" onClick={() => begin(hero.id)}>
                    {hero.name} – {hero.role}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
