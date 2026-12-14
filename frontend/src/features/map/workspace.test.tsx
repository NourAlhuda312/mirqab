import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import App from '../../App';
import { LocaleProvider } from '../../i18n';

it('keeps service mode separate from synthetic map controls and never invents a spatial context', async () => {
  localStorage.setItem('mirqab.language', 'en');
  const fetchImpl = vi.fn<typeof fetch>(); vi.stubGlobal('fetch', fetchImpl);
  render(<LocaleProvider><App/></LocaleProvider>);
  await userEvent.click(screen.getByRole('button', { name: 'Enter the workspace' }));
  await userEvent.click(screen.getByRole('button', { name: 'Map View' }));
  expect(screen.getByRole('region', { name: 'Interactive campus map' })).toBeTruthy();
  const mode = screen.getByRole('group', { name: 'Map display mode' });
  await userEvent.click(within(mode).getByRole('button', { name: 'Service map' }));
  expect(screen.getByText('Waiting for an approved study area')).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Interactive campus map' })).toBeNull();
  expect(screen.queryByRole('region', { name: 'Selected issue' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
  expect(screen.queryByText('Priority watchlist')).toBeNull();
  expect((screen.getByRole('button', { name: 'Notifications' }) as HTMLButtonElement).disabled).toBe(true);
  expect(fetchImpl).not.toHaveBeenCalled();
  await userEvent.click(within(mode).getByRole('button', { name: 'Design preview' }));
  expect(screen.getByRole('region', { name: 'Interactive campus map' })).toBeTruthy();
  expect(fetchImpl).not.toHaveBeenCalled();
});
