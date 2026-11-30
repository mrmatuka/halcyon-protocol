import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AndroidUpdates } from '../../src/platform/AndroidUpdates';

const updater = vi.hoisted(() => ({ check: vi.fn(), install: vi.fn() }));

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true },
  registerPlugin: () => updater,
}));
vi.mock('../../src/platform/environment', () => ({ androidBuild: true }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('preserves books before opening Android permissions or the installer', async () => {
  updater.check.mockResolvedValue({ status: 'available', version: '1.2.0' });
  updater.install
    .mockResolvedValueOnce({ status: 'permission' })
    .mockResolvedValueOnce({ status: 'installer' });
  const preserve = vi.fn().mockResolvedValue(undefined);
  render(<AndroidUpdates visible preserveSaves={preserve} />);
  expect(await screen.findByText('Elérhető verzió: 1.2.0')).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Frissítés' }));
  expect(await screen.findByText(/Engedélyezd/)).toBeVisible();
  expect(preserve.mock.invocationCallOrder[0]).toBeLessThan(
    updater.install.mock.invocationCallOrder[0],
  );
  expect(updater.install).toHaveBeenLastCalledWith({ version: '1.2.0' });

  fireEvent.click(screen.getByRole('button', { name: 'Frissítés' }));
  expect(await screen.findByText(/az Android kér megerősítést/)).toBeVisible();
  expect(preserve).toHaveBeenCalledTimes(2);
});

it('keeps the existing app when its book archive cannot be preserved', async () => {
  updater.check.mockResolvedValue({ status: 'available', version: '1.2.0' });
  const preserve = vi.fn().mockRejectedValue(new Error('Storage unavailable'));
  render(<AndroidUpdates visible preserveSaves={preserve} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Frissítés' }));
  expect(await screen.findByText('A frissítés nem indult el.')).toBeVisible();
  expect(updater.install).not.toHaveBeenCalled();
});
