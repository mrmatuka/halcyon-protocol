import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DiceRollPanel } from '../../../src/ui/components/DiceRollPanel';
import type { CheckResult } from '../../../src/engine/core/checks';

describe('F5.4 – DiceRollPanel', () => {
  it('megjeleníti a dobott kockákat, összeget, küszöböt és siker visszajelzést', () => {
    const result: CheckResult = {
      stat: 'reflex',
      dice: [3, 4],
      total: 7,
      baseStat: 7,
      modifier: 1,
      target: 8,
      success: true,
      cardUsed: null,
      rerolledFrom: null,
    };

    render(<DiceRollPanel result={result} />);
    const region = screen.getByRole('status');
    expect(region).toHaveTextContent(/Reflex/i);
    expect(region).toHaveTextContent(/3 \+ 4 = 7/);
    expect(region).toHaveTextContent(/8/);
    expect(region).toHaveTextContent(/Siker/i);
  });

  it('kudarcnál és újradobásnál is pontos visszajelzést ad', () => {
    const result: CheckResult = {
      stat: 'kitartas',
      dice: [5, 6],
      total: 11,
      baseStat: 8,
      modifier: 0,
      target: 8,
      success: false,
      cardUsed: 'reroll',
      rerolledFrom: { dice: [6, 5], total: 11 },
    };

    render(<DiceRollPanel result={result} />);
    const region = screen.getByRole('status');
    expect(region).toHaveTextContent(/Kudarc/i);
    expect(region).toHaveTextContent(/újradobás/i);
  });

  it('autoSuccess kártyánál jelzi az automatikus sikert', () => {
    const result: CheckResult = {
      stat: 'technika',
      dice: null,
      total: null,
      baseStat: 10,
      modifier: 0,
      target: 10,
      success: true,
      cardUsed: 'autoSuccess',
      rerolledFrom: null,
    };

    render(<DiceRollPanel result={result} />);
    expect(screen.getByRole('status')).toHaveTextContent(/automatikus siker/i);
  });

  it('modális dialógusként nyílik, esélysávot mutat, és a Tovább gomb bezárja', async () => {
    const user = userEvent.setup();
    const result: CheckResult = {
      stat: 'reflex',
      dice: [3, 4],
      total: 7,
      baseStat: 7,
      modifier: 0,
      target: 7,
      success: true,
      cardUsed: null,
      rerolledFrom: null,
    };

    render(<DiceRollPanel result={result} />);
    const panel = screen.getByRole('dialog');
    expect(panel).toHaveTextContent(/kb\. 58%/);
    await user.click(screen.getByRole('button', { name: 'Tovább a történetben' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('kudarc után felkínálja az újradobást, siker után nem', async () => {
    const failure: CheckResult = {
      stat: 'reflex',
      dice: [1, 2],
      total: 3,
      baseStat: 2,
      modifier: 0,
      target: 2,
      success: false,
      cardUsed: null,
      rerolledFrom: null,
    };
    let rerolled = 0;
    const { unmount } = render(
      <DiceRollPanel
        result={failure}
        reroll={{ label: 'Kártya: Adrenalin – újradobás', onReroll: () => rerolled++ }}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /újradobás/ }));
    expect(rerolled).toBe(1);
    unmount();
    render(
      <DiceRollPanel
        result={{ ...failure, success: true }}
        reroll={{ label: 'Kártya: Adrenalin – újradobás', onReroll: () => rerolled++ }}
      />,
    );
    expect(screen.queryByRole('button', { name: /újradobás/ })).toBeNull();
  });
});
