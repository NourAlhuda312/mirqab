import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createApiClient } from '../../api/client';
import { LocaleProvider } from '../../i18n';
import { deferred, errorReply, reply } from '../../test/fixtures';
import { catalog, record } from './fixtures';
import { useDatasetSelection } from './useDatasetSelection';
import { DataSelectionPanel } from './DataSelectionPanel';

function view(fetchImpl: typeof fetch, language = 'en') {
  localStorage.setItem('mirqab.language', language);
  const client = createApiClient({ fetchImpl });
  function Harness() { return <DataSelectionPanel selection={useDatasetSelection(client)}/>; }
  return render(<LocaleProvider><Harness/></LocaleProvider>);
}
it('shows loading and disables selectors until the catalogue arrives', () => {
  const task = deferred<Response>(); const { unmount } = view(vi.fn<typeof fetch>().mockReturnValue(task.promise));
  expect(screen.getByText('Checking the service…')).toBeTruthy();
  expect((screen.getByRole('combobox', { name: 'Dataset' }) as HTMLSelectElement).disabled).toBe(true);
  expect((screen.getByRole('combobox', { name: 'Study area' }) as HTMLSelectElement).disabled).toBe(true);
  unmount();
});
it('shows an explicit empty result without adding demo options', async () => {
  view(vi.fn<typeof fetch>().mockResolvedValue(reply(catalog())));
  await screen.findByText('No records were returned for this selection.');
  expect(within(screen.getByRole('combobox', { name: 'Dataset' })).getAllByRole('option')).toHaveLength(1);
});
it('shows 501 feedback with a retry and does not substitute local sample data', async () => {
  const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(errorReply('NOT_IMPLEMENTED', 501)).mockResolvedValueOnce(reply(catalog(record())));
  view(fetchImpl); await screen.findByText('This service is not implemented yet. No live result is available.');
  expect(screen.queryByRole('option', { name: 'TEST_DATA_A' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Refresh data sources' }));
  await screen.findByRole('option', { name: 'TEST_DATA_A' }); expect(fetchImpl).toHaveBeenCalledTimes(2);
});
it('requires an explicit version, preserves unknown counts and keeps AOI disabled', async () => {
  view(vi.fn<typeof fetch>().mockResolvedValue(reply(catalog(record(), record({ version: 'v2', record_count: 0 })))));
  await screen.findByRole('option', { name: 'TEST_DATA_A' });
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Dataset' }), 'TEST_DATA_A');
  expect(screen.queryByText('Evidence status')).toBeNull();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Dataset version' }), 'v1');
  expect(screen.getByText('Unknown')).toBeTruthy(); expect(screen.getByText('TEST_SOURCE')).toBeTruthy(); expect(screen.getByText('Historical')).toBeTruthy();
  expect(screen.getByText('Historical evidence is excluded until you explicitly include it.')).toBeTruthy();
  await userEvent.click(screen.getByRole('checkbox', { name: 'Include historical evidence' }));
  expect(screen.getByText('Analysis is waiting for an approved study area.')).toBeTruthy();
  expect((screen.getByRole('combobox', { name: 'Study area' }) as HTMLSelectElement).disabled).toBe(true);
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Dataset version' }), 'v2');
  expect(screen.queryByText('Unknown')).toBeNull(); expect(screen.getByText('0')).toBeTruthy();
});
it('rejects an ambiguous catalogue as an error without selecting either record', async () => {
  view(vi.fn<typeof fetch>().mockResolvedValue(reply(catalog(record(), record({ record_count: 7 })))));
  await screen.findByText('The service returned an incomplete response. No verified result is available.');
  expect(screen.queryByRole('option', { name: 'TEST_DATA_A' })).toBeNull();
});
it('localizes the interface into Arabic while preserving source identifiers', async () => {
  view(vi.fn<typeof fetch>().mockResolvedValue(reply(catalog(record({ state: 'provisional' })))), 'ar');
  await screen.findByRole('option', { name: 'TEST_DATA_A' });
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'مجموعة البيانات' }), 'TEST_DATA_A');
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'نسخة البيانات' }), 'v1');
  expect(screen.getByText('أولية')).toBeTruthy(); expect(screen.getByText('هذه السجلات ما زالت تحتاج إلى تحقق.')).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Data selection' })).toBeNull();
  expect((screen.getByRole('combobox', { name: 'منطقة الدراسة' }) as HTMLSelectElement).disabled).toBe(true);
});
