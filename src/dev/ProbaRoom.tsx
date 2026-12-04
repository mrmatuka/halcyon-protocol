import { useState } from 'react';
import { registerBuiltinEngines } from '../engine/host/engines';
import { startBook, type HostState } from '../engine/host/host';
import { initialBookCore, loadBook, type BookFiles } from '../engine/host/loadBook';
import { resetEnginesForTest } from '../engine/host/registry';
import { ExplorationPlayer } from '../ui/explore/ExplorationPlayer';

/**
 * Fejlesztői belépő a próbaszobához (csak DEV build, `#/dev/proba`). Nem része a katalógusnak és a
 * kiadásnak; a tartalom a tesztfixture-ből jön. A mentés (localStorage) a szoba közepén való folytatást teszteli.
 */
const files = import.meta.glob('../../tests/fixtures/exploration/proba-szoba/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;
const read = (name: string): unknown =>
  files[`../../tests/fixtures/exploration/proba-szoba/${name}`];

const KEY = 'dev.proba.host';

function build() {
  resetEnginesForTest();
  registerBuiltinEngines();
  const bookFiles: BookFiles = {
    manifest: read('manifest.json') as BookFiles['manifest'],
    heroes: read('heroes.json'),
    items: read('items.json'),
    chapters: read('chapters.json'),
    files: Object.fromEntries(
      ['bevezeto.json', 'szoba.json', 'vege.json'].map((n) => [n, read(n)]),
    ),
  };
  const loaded = loadBook(bookFiles);
  if (loaded.errors.length) throw new Error(loaded.errors.map((e) => e.message).join('\n'));
  return loaded;
}

function load(): HostState | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as HostState) : null;
  } catch {
    return null;
  }
}

export function ProbaRoom() {
  const [loaded] = useState(build);
  const fresh = () => startBook(loaded.book, initialBookCore(loaded), 2026);
  const [host, setHost] = useState<HostState>(() => load() ?? fresh());
  const overlay = new URLSearchParams(location.hash.split('?')[1] ?? '').has('overlay');
  return (
    <main>
      <ExplorationPlayer
        book={loaded.book}
        host={host}
        overlay={overlay}
        onHost={(next) => {
          try {
            localStorage.setItem(KEY, JSON.stringify(next));
          } catch {
            /* a mentés csak kényelmi funkció */
          }
          setHost(next);
        }}
      />
      <p style={{ textAlign: 'center' }}>
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.removeItem(KEY);
            } catch {
              /* nincs mit törölni */
            }
            setHost(fresh());
          }}
        >
          Újrakezdés
        </button>
      </p>
    </main>
  );
}
