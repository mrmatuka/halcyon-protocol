import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { readBookFiles } from '../../tools/lib/bookTools';
import { registerBuiltinEngines } from '../../src/engine/host/engines';
import { startBook, type HostState } from '../../src/engine/host/host';
import { initialBookCore, loadBook } from '../../src/engine/host/loadBook';
import { resetEnginesForTest } from '../../src/engine/host/registry';
import { ExplorationPlayer } from '../../src/ui/explore/ExplorationPlayer';

function setup() {
  resetEnginesForTest();
  registerBuiltinEngines();
  const loaded = loadBook(readBookFiles('adventures/_proba-szoba'));
  const first = startBook(loaded.book, initialBookCore(loaded), 7);
  let latest: HostState = first;
  function Harness() {
    const [host, setHost] = useState(first);
    return (
      <ExplorationPlayer
        book={loaded.book}
        host={host}
        onHost={(h) => {
          latest = h;
          setHost(h);
        }}
      />
    );
  }
  render(<Harness />);
  return {
    get host() {
      return latest;
    },
  };
}

const click = async (name: string | RegExp, within_?: HTMLElement) => {
  const scope = within_ ? within(within_) : screen;
  await userEvent.click(scope.getByRole('button', { name }));
};
/** A lista nézet a dokk „Lista” gombjával nyíló alsó lapon van. */
const list = async () => {
  if (!screen.queryByRole('region', { name: 'Mit látok itt?' }))
    await userEvent.click(screen.getByRole('button', { name: 'Lista' }));
  return screen.getByRole('region', { name: 'Mit látok itt?' });
};
const panel = (name: string) => screen.getByRole('region', { name });

describe('ExplorationPlayer', () => {
  beforeEach(() => document.body.replaceChildren());

  it('végigjátszható a próbaszoba felületen át (story → szoba → story)', async () => {
    const s = setup();
    await click('Beljebb lépsz');
    await click('A dolgozószobába mész');
    expect(screen.getByRole('heading', { name: 'Dolgozószoba' })).toBeTruthy();
    expect(screen.getByTestId('clock').textContent).toBe('23:00');

    await click('Fogas', await list());
    await click('Felvesz', panel('Fogas'));
    await click('Fali óra', await list());
    await click('Felvesz', panel('Fali óra'));
    await click('Zseblámpa', screen.getByRole('region', { name: 'Tárgyaim' }));
    await click('Elem', screen.getByRole('region', { name: 'Tárgyaim' }));
    expect(s.host.game.core.items).toContain('zseblampa_mukodo');

    await click('Váza', await list());
    await click('Felvesz', panel('Váza'));
    await click('Fiók', await list());
    await click(/Használ: Rézkulcs/, panel('Fiók'));
    // Egy művelet után a lap bezárul; a következő lépéshez újra rá kell koppintani.
    await click('Fiók', await list());
    await click('Felvesz', panel('Fiók'));
    await click('Tábla', await list());
    await click('Megvizsgál', panel('Tábla'));
    await click('Könyvespolc', await list());
    await click('Megmozdít', panel('Könyvespolc'));

    await click('Titkos ajtó', await list());
    expect(screen.getByRole('heading', { name: 'Kamra' })).toBeTruthy();
    await click('Széf', await list());
    const dial = async (code: string) => {
      for (const [i, d] of [...code].entries()) {
        const input = within(panel('Széf')).getByLabelText(`${i + 1}. számjegy`);
        await userEvent.clear(input);
        await userEvent.type(input, d);
      }
      await click('Kipróbálom', panel('Széf'));
    };
    await dial('0000');
    expect(s.host.game.core.items).not.toContain('kijarat_kulcs');
    await dial('1927');
    expect(s.host.game.core.items).toContain('kijarat_kulcs');

    await click('Vissza', await list());
    await click('Bejárati ajtó', await list());
    await click(/Használ: Kijárati kulcs/, panel('Bejárati ajtó'));
    for (let i = 0; i < 20 && s.host.game.book.endingId === null; i++) {
      await click('Bejárati ajtó', await list());
      await click('Megmozdít', panel('Bejárati ajtó'));
    }
    expect(s.host.game.book.endingId).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('véget ért');
  }, 60_000);

  it('a zárt kijárat jelölt, kattintásra üzenetet ad, a helyszín nem változik', async () => {
    setup();
    await click('Beljebb lépsz');
    await click('A dolgozószobába mész');
    await click('Könyvespolc', await list());
    await click('Megmozdít', panel('Könyvespolc'));
    await click('Titkos ajtó', await list());
    expect(screen.getByRole('heading', { name: 'Dolgozószoba' })).toBeTruthy();
    expect(screen.getAllByText('Túl sötét van, nem látsz be.').length).toBeGreaterThan(0);
  }, 30_000);
});

describe('ExplorationPlayer: sorrend-feladvány', () => {
  beforeEach(() => document.body.replaceChildren());

  it('a szimbólumokat sorrendben kiválasztva, a Megad gombbal adja be (hibás után az idő nő, helyesnél kinyílik)', async () => {
    const { sampleExploration, hash } = await import('../fixtures/exploreSample');
    resetEnginesForTest();
    registerBuiltinEngines();
    const symbols = ['a', 'b', 'c'].map((id) => ({ id, label: { hu: `Jel ${id}` } }));
    const def = {
      ...sampleExploration,
      puzzles: sampleExploration.puzzles.map((p) => ({
        ...p,
        kind: 'sequence' as const,
        length: 3,
        symbols,
        hashes: [hash('a,c,b')],
      })),
    };
    const book = {
      start: 'main',
      chapters: { main: { engine: 'exploration' as const, def } },
      view: { heroes: [], items: [] },
      clock: undefined,
    };
    const start = startBook(
      book as never,
      { items: [], flags: {}, counters: {}, clues: [], clock: 0 },
      3,
    );
    let latest: HostState = start;
    function Harness() {
      const [host, setHost] = useState(start);
      return (
        <ExplorationPlayer
          book={book as never}
          host={host}
          onHost={(h) => {
            latest = h;
            setHost(h);
          }}
        />
      );
    }
    render(<Harness />);
    await click('Széf', await list());
    const submit = () => screen.getByRole('button', { name: 'Megad' }) as HTMLButtonElement;
    expect(submit().disabled).toBe(true);

    await click('Jel b');
    await click('Jel a');
    await click('Jel c');
    expect(screen.getByTestId('sequence-chosen').textContent).toBe('Jel b → Jel a → Jel c');
    expect(screen.getByRole('button', { name: 'Jel a' })).toHaveProperty('disabled', true);
    await userEvent.click(submit());
    expect(latest.game.core.clock).toBeGreaterThan(0);
    expect(screen.getByTestId('sequence-chosen').textContent).toBe('…');

    await click('Jel a');
    await click('Jel b');
    await click('Töröl');
    await click('Jel c');
    await click('Jel b');
    await userEvent.click(submit());
    const state = latest.game.book.chapters.main.state as { objectStates: Record<string, string> };
    expect(state.objectStates.szef).toBe('nyitva');
  });
});
