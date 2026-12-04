import { useMemo, useState } from 'react';
import { deserializeGameToV2, serializeGameV2 } from '../../engine/serialization';
import { registerBuiltinEngines } from '../../engine/host/engines';
import { startBook, type HostState } from '../../engine/host/host';
import { initialBookCore, loadBook } from '../../engine/host/loadBook';
import type { Adventure } from '../../platform/adventure';
import { localizedLabel } from '../../platform/adventure';
import type { KeyValueStorage } from '../../persistence/playerStorage';
import { ExplorationPlayer } from './ExplorationPlayer';

const combinedSaveKey = (bookId: string) => `kalandjatek:combined:${bookId}`;

const newSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0];

interface Props {
  adventure: Adventure;
  locale: 'hu' | 'en';
  storage: KeyValueStorage;
  onLibrary: () => void;
}

/**
 * Fejezetes (több motoros) könyv lejátszója: a könyvszintű gazdán fut, v2 mentéssel (egy automatikus hely).
 * A csak story könyvek változatlanul a mai `App` útján mennek.
 */
export function CombinedGame({ adventure, locale, storage, onLibrary }: Props) {
  const loaded = useMemo(() => {
    registerBuiltinEngines();
    return loadBook(adventure.combined!);
  }, [adventure]);
  const key = combinedSaveKey(adventure.manifest.id);
  const [host, setHost] = useState<HostState | null>(() => {
    try {
      const raw = storage.getItem(key);
      if (!raw) return null;
      const { state, rng } = deserializeGameToV2(raw);
      return { game: state, rng };
    } catch {
      return null;
    }
  });
  const hu = locale === 'hu';
  const begin = (heroId: string) =>
    setHost(startBook(loaded.book, initialBookCore(loaded, heroId), newSeed()));
  const heroes = loaded.book.view.heroes;

  return (
    <main className="app-shell">
      <div className="combined-toolbar">
        <button type="button" className="btn btn--secondary" onClick={onLibrary}>
          {hu ? 'Vissza a polcra' : 'Back to the shelf'}
        </button>
        <h1>{localizedLabel(adventure.manifest.title, locale)}</h1>
        {host && (
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => {
              storage.removeItem(key);
              setHost(null);
            }}
          >
            {hu ? 'Újrakezdés' : 'Restart'}
          </button>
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
            try {
              storage.setItem(key, serializeGameV2(next.game, next.rng));
            } catch {
              /* a mentés hibája nem állíthatja meg a játékot */
            }
            setHost(next);
          }}
        />
      ) : heroes.length === 0 ? (
        <p>{hu ? 'Ehhez a könyvhöz nincs hős.' : 'This book has no hero.'}</p>
      ) : (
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
      )}
    </main>
  );
}
