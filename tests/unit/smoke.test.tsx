import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Platform } from '../../src/platform/Platform';

describe('smoke', () => {
  it('üres mentési állapotban a Kalandpolcot nyitja meg', async () => {
    localStorage.setItem('kalandjatek:locale', 'hu');
    const user = userEvent.setup();
    render(<Platform />);
    expect(await screen.findByRole('heading', { name: 'Kalandpolc' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Folytatás' }));
    expect(screen.getByText('Nincs folyamatban lévő kalandod.')).toBeInTheDocument();
  });
});
