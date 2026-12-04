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
  const loaded = loadBook(readBookFiles('tests/fixtures/exploration/proba-szoba'));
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
const list = () => screen.getByRole('region', { name: 'Mit látok itt?' });
const panel = (name: string) => screen.getByRole('region', { name });

describe('ExplorationPlayer', () => {
  beforeEach(() => document.body.replaceChildren());

  it('végigjátszható a próbaszoba felületen át (story → szoba → story)', async () => {
    const s = setup();
    await click('Beljebb lépsz');
    await click('A dolgozószobába mész');
    expect(screen.getByRole('heading', { name: 'Dolgozószoba' })).toBeTruthy();
    expect(screen.getByTestId('clock').textContent).toBe('23:00');

    await click('Fogas', list());
    await click('Felvesz', panel('Fogas'));
    await click('Fali óra', list());
    await click('Felvesz', panel('Fali óra'));
    await click('Zseblámpa', screen.getByRole('region', { name: 'Tárgyaim' }));
    await click('Elem', screen.getByRole('region', { name: 'Tárgyaim' }));
    expect(s.host.game.core.items).toContain('zseblampa_mukodo');

    await click('Váza', list());
    await click('Felvesz', panel('Váza'));
    await click('Fiók', list());
    await click(/Használ: Rézkulcs/, panel('Fiók'));
    await click('Felvesz', panel('Fiók'));
    await click('Tábla', list());
    await click('Megvizsgál', panel('Tábla'));
    await click('Könyvespolc', list());
    await click('Megmozdít', panel('Könyvespolc'));

    await click('Titkos ajtó', list());
    expect(screen.getByRole('heading', { name: 'Kamra' })).toBeTruthy();
    await click('Széf', list());
    const safe = panel('Széf');
    await userEvent.type(within(safe).getByLabelText('Négyjegyű kód?'), '0000');
    await click('Megad', safe);
    expect(s.host.game.core.items).not.toContain('kijarat_kulcs');
    await userEvent.type(within(panel('Széf')).getByLabelText('Négyjegyű kód?'), '1927');
    await click('Megad', panel('Széf'));
    expect(s.host.game.core.items).toContain('kijarat_kulcs');

    await click('Vissza', list());
    await click('Bejárati ajtó', list());
    await click(/Használ: Kijárati kulcs/, panel('Bejárati ajtó'));
    for (let i = 0; i < 20 && s.host.game.book.endingId === null; i++)
      await click('Megmozdít', panel('Bejárati ajtó'));
    expect(s.host.game.book.endingId).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('véget ért');
  }, 60_000);

  it('a zárt kijárat jelölt, kattintásra üzenetet ad, a helyszín nem változik', async () => {
    setup();
    await click('Beljebb lépsz');
    await click('A dolgozószobába mész');
    await click('Könyvespolc', list());
    await click('Megmozdít', panel('Könyvespolc'));
    await click('Titkos ajtó', list());
    expect(screen.getByRole('heading', { name: 'Dolgozószoba' })).toBeTruthy();
    expect(screen.getByText('Túl sötét van, nem látsz be.')).toBeTruthy();
  }, 30_000);
});
