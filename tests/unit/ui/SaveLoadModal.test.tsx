import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SaveLoadModal } from '../../../src/ui/components/SaveLoadModal';
import type { SaveSlotSummary } from '../../../src/persistence/saveRepository';

const slots: SaveSlotSummary[] = [
  {
    slotId: 'autosave',
    status: 'ok',
    metadata: {
      slotId: 'autosave',
      savedAt: '2026-11-25T22:15:00.000Z',
      nodeTitle: 'Zárlat',
      heroName: 'Vass Dóra',
    },
  },
  { slotId: 'slot1', status: 'empty' },
  { slotId: 'slot2', status: 'corrupted', error: 'Sérült mentés' },
  { slotId: 'slot3', status: 'empty' },
];

describe('F5.7 – SaveLoadModal', () => {
  it('megjeleníti a slotokat, metaadatokat, sérült állapotot, és kezeli a mentés/betöltés/törlés műveleteket', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const onLoad = vi.fn();
    const onDelete = vi.fn();
    const onClose = vi.fn();

    render(
      <SaveLoadModal
        slots={slots}
        canSave={true}
        message={null}
        onSave={onSave}
        onLoad={onLoad}
        onDelete={onDelete}
        onClose={onClose}
      />,
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Vass Dóra/)).toBeInTheDocument();
    expect(screen.getByText(/Zárlat/)).toBeInTheDocument();
    expect(screen.getByText(/Sérült mentés/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Betöltés.*Automentés/i }));
    expect(onLoad).toHaveBeenCalledWith('autosave');

    await user.click(screen.getByRole('button', { name: /Mentés.*1\. mentés/i }));
    expect(onSave).toHaveBeenCalledWith('slot1');

    await user.click(screen.getByRole('button', { name: /Törlés:.*2\. mentés/i }));
    expect(onDelete).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /Mentés törlése:.*2\. mentés/i }));
    expect(onDelete).toHaveBeenCalledExactlyOnceWith('slot2');

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('a törlés megerősítést kér, a Mégse és az Escape pedig csak a megerősítést zárja', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    const onClose = vi.fn();

    render(
      <SaveLoadModal
        slots={slots}
        canSave={true}
        message={null}
        onSave={vi.fn()}
        onLoad={vi.fn()}
        onDelete={onDelete}
        onClose={onClose}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Törlés:.*Automentés/i }));
    expect(screen.getByText('Biztosan törlöd ezt a mentést?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mégse' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Mégse' }));
    expect(screen.queryByText('Biztosan törlöd ezt a mentést?')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Törlés:.*Automentés/i }));
    await user.keyboard('{Escape}');
    expect(screen.queryByText('Biztosan törlöd ezt a mentést?')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('az Android vissza gomb előbb a törlés megerősítését, majd az ablakot zárja', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    const onClose = vi.fn();

    render(
      <SaveLoadModal
        slots={slots}
        canSave={true}
        message={null}
        onSave={vi.fn()}
        onLoad={vi.fn()}
        onDelete={onDelete}
        onClose={onClose}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Törlés:.*Automentés/i }));
    expect(screen.getByText('Biztosan törlöd ezt a mentést?')).toBeInTheDocument();

    fireEvent(window, new Event('kalandpolc:android-back'));
    expect(screen.queryByText('Biztosan törlöd ezt a mentést?')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent(window, new Event('kalandpolc:android-back'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('U12 – az automentésen legutóbbi címke, a megtelt helyen bélyegkép és relatív idő, az üres helyen „Mentés ide”', () => {
    const recent = new Date(Date.now() - 5 * 60_000).toISOString();
    const withNode: SaveSlotSummary[] = [
      {
        slotId: 'autosave',
        status: 'ok',
        nodeId: 'n14',
        metadata: {
          slotId: 'autosave',
          savedAt: recent,
          nodeTitle: 'Zárlat',
          heroName: 'Vass Dóra',
        },
      },
      { slotId: 'slot1', status: 'empty' },
    ];
    const { container } = render(
      <SaveLoadModal
        slots={withNode}
        canSave
        message={null}
        onSave={vi.fn()}
        onLoad={vi.fn()}
        onDelete={vi.fn()}
        onClose={vi.fn()}
        currentTitle="Szervizakna"
        thumbnail={(nodeId) => (nodeId === 'n14' ? { url: '/kep.webp' } : undefined)}
      />,
    );
    expect(screen.getByText('legutóbbi')).toBeInTheDocument();
    expect(container.querySelector('img.slot-item__thumb')).toHaveAttribute('src', '/kep.webp');
    expect(container.querySelector('time')).toHaveTextContent(/5 perc/);
    expect(screen.getByText(/Mentés ide:/)).toHaveTextContent('Szervizakna');
  });
});
