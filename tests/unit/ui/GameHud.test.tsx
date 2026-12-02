import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GameHud } from '../../../src/ui/components/GameHud';
import { sampleHeroes } from '../../fixtures/sampleContent';
import type { GameState } from '../../../src/engine/schema';

const state: GameState = {
  heroId: 'dora',
  nodeId: 'n01_start',
  stats: { reflex: 7, technika: 10, kitartas: 8, szerencse: 6, eletero: 9 },
  maxHp: 12,
  items: [],
  flags: {},
  cardUsed: false,
  endingId: null,
};

describe('U9 – GameHud', () => {
  it('az életerőt, a szerencsét és a kártya állapotát mutatja, koppintásra megnyílik a karakter', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<GameHud hero={sampleHeroes[0]} state={state} onOpen={onOpen} />);

    const hud = screen.getByTestId('game-hud');
    expect(hud).toHaveTextContent('9 / 12');
    expect(hud).toHaveTextContent('6');
    expect(hud).toHaveTextContent('Kész');
    await user.click(screen.getByRole('button', { name: /Karakter megnyitása/ }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('elhasznált kártyánál Elhasználva feliratot mutat', () => {
    render(
      <GameHud
        hero={sampleHeroes[0]}
        state={{ ...state, cardUsed: true }}
        onOpen={() => undefined}
      />,
    );
    expect(screen.getByTestId('game-hud')).toHaveTextContent('Elhasználva');
  });
});
