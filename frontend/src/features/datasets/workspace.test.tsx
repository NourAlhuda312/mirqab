import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import App from '../../App';
import { LocaleProvider } from '../../i18n';
import { reply } from '../../test/fixtures';
import { catalog, record, workspace } from './fixtures';

it('keeps research dataset selection in project administration and preserves the chosen version', async () => {
  localStorage.setItem('mirqab.language', 'en');
  const fetchImpl = vi.fn<typeof fetch>().mockImplementation(async url=>reply(String(url).endsWith('/v1/workspace')?workspace():catalog(record()))); vi.stubGlobal('fetch', fetchImpl);
  render(<LocaleProvider><App/></LocaleProvider>);
  expect(screen.queryByRole('combobox',{name:'Dataset'})).toBeNull();
  await userEvent.click(screen.getAllByRole('button', { name: 'Project administration' })[0]);
  await screen.findByRole('option', { name: 'TEST_DATA_A' });
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Dataset' }), 'TEST_DATA_A');
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Dataset version' }), 'v1');
  await userEvent.click(screen.getByRole('button', { name: 'Dashboard' }));
  expect(screen.queryByRole('combobox',{name:'Dataset'})).toBeNull();
  await userEvent.click(screen.getAllByRole('button', { name: 'Project administration' })[0]);
  expect((screen.getByRole('combobox', { name: 'Dataset version' }) as HTMLSelectElement).value).toBe('v1');
  expect(fetchImpl).toHaveBeenCalledTimes(2);
  expect(fetchImpl.mock.calls.some(([url])=>String(url).endsWith('/v1/workspace'))).toBe(true);
});
