import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import App from '../../App';
import { LocaleProvider } from '../../i18n';
import { reply } from '../../test/fixtures';
import { catalog, record, workspace } from './fixtures';

it('loads selection through settings, preserves it across navigation and keeps the preview labeled', async () => {
  localStorage.setItem('mirqab.language', 'en');
  const fetchImpl = vi.fn<typeof fetch>().mockImplementation(async url=>reply(String(url).endsWith('/v1/workspace')?workspace():catalog(record()))); vi.stubGlobal('fetch', fetchImpl);
  render(<LocaleProvider><App/></LocaleProvider>);
  expect(fetchImpl).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Enter the workspace' }));
  expect(fetchImpl).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Data selection' }));
  await screen.findByRole('option', { name: 'TEST_DATA_A' });
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Dataset' }), 'TEST_DATA_A');
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Dataset version' }), 'v1');
  await userEvent.click(screen.getByRole('button', { name: 'Dashboard' }));
  expect(screen.getByText('Design preview')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Data selection' }));
  expect((screen.getByRole('combobox', { name: 'Dataset version' }) as HTMLSelectElement).value).toBe('v1');
  expect(fetchImpl).toHaveBeenCalledTimes(2);
  expect(fetchImpl.mock.calls.some(([url])=>String(url).endsWith('/v1/workspace'))).toBe(true);
});
