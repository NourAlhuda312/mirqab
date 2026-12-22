import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createApiClient } from '../../api/client';
import { LocaleProvider } from '../../i18n';
import { deferred, errorReply, reply } from '../../test/fixtures';
import { ServiceMapPanel } from './ServiceMapPanel';
import { feature, mapResult, selection } from './fixtures';

// Leaflet itself is checked in a real browser, not simulated by jsdom.
vi.mock('../../components/MapPanel', () => ({ default: () => <div data-testid="geometry-layer"/> }));
function view(fetchImpl: typeof fetch, approved = true, language = 'en') {
  localStorage.setItem('mirqab.language', language);
  const client = createApiClient({ fetchImpl }); const choose = vi.fn();
  const props = { client, onChooseData: choose, selection: approved ? selection : undefined };
  return { ...render(<LocaleProvider><ServiceMapPanel {...props}/></LocaleProvider>), client, choose };
}

it('makes no requests and shows no geometry without an approved area and bounds', async () => {
  const fetchImpl = vi.fn<typeof fetch>(); const { choose } = view(fetchImpl, false);
  expect(screen.getByText('Waiting for an approved study area')).toBeTruthy();
  expect((screen.getByRole('button', { name: 'Load mapped records' }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.queryByTestId('geometry-layer')).toBeNull(); expect(fetchImpl).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Data selection' })); expect(choose).toHaveBeenCalledOnce();
});

it('uses the existing search contract and separates unlocated and rejected records', async () => {
  const result = mapResult([feature(), feature('TEST_ONLY_NULL', null), feature('TEST_ONLY_INVALID', { type: 'Point', coordinates: [250000, 170000] })]);
  result.data.next_cursor = 'TEST_ONLY_CURSOR'; result.warnings = ['TEST_ONLY_SOURCE_WARNING'];
  const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(reply(result)); view(fetchImpl);
  await userEvent.click(screen.getByRole('button', { name: 'Load mapped records' }));
  await screen.findByTestId('geometry-layer');
  expect(screen.getByText('TEST_ONLY_NULL')).toBeTruthy(); expect(screen.getByText('TEST_ONLY_INVALID')).toBeTruthy();
  expect(screen.getByText('Only part of the result was returned. Loading further pages is not available yet.')).toBeTruthy();
  expect(screen.getByText('TEST_ONLY_SOURCE_WARNING')).toBeTruthy();
  const [url, init] = fetchImpl.mock.calls[0];
  expect(String(url)).toMatch(/\/v1\/assets\/search$/);
  expect(JSON.parse(String(init?.body))).toEqual({ ...selection.context, limit: 200 });
  expect(init?.cache).toBe('no-store'); expect(screen.queryByText('MQ-0241')).toBeNull();
});

it('shows actual service failure and supports retry without preview fallback', async () => {
  const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(errorReply('NOT_IMPLEMENTED', 501)).mockResolvedValueOnce(reply(mapResult([])));
  view(fetchImpl); await userEvent.click(screen.getByRole('button', { name: 'Load mapped records' }));
  await screen.findByText('This service is not implemented yet. No live result is available.');
  expect(screen.queryByTestId('geometry-layer')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Load mapped records' }));
  await screen.findByText('No records were returned for this selection.'); expect(fetchImpl).toHaveBeenCalledTimes(2);
});

it('displays the domain partial-result warning even when no cursor is available', async () => {
  const result = mapResult();
  const warning = 'Partial search result: additional matching assets were omitted by the limit. Loading further pages is not available yet.';
  result.data.next_cursor = null; result.warnings = [warning];
  view(vi.fn<typeof fetch>().mockResolvedValue(reply(result)));
  await userEvent.click(screen.getByRole('button', { name: 'Load mapped records' }));
  await screen.findByText(warning);
  expect(screen.getByTestId('geometry-layer')).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Source warnings' })).toBeTruthy();
});

it('displays unlocated-only results without calling them an empty corridor', async () => {
  view(vi.fn<typeof fetch>().mockResolvedValue(reply(mapResult([feature('TEST_ONLY_NULL', null)]))));
  await userEvent.click(screen.getByRole('button', { name: 'Load mapped records' }));
  await screen.findByText('TEST_ONLY_NULL'); expect(screen.queryByText('No records were returned for this selection.')).toBeNull();
  expect(screen.queryByTestId('geometry-layer')).toBeNull();
});

it('rejects a response attributed to a different dataset version', async () => {
  const result = mapResult(); result.provenance.dataset_version = 'TEST_ONLY_WRONG_VERSION';
  view(vi.fn<typeof fetch>().mockResolvedValue(reply(result)));
  await userEvent.click(screen.getByRole('button', { name: 'Load mapped records' }));
  await screen.findByText('The service returned an incomplete response. No verified result is available.');
  expect(screen.queryByTestId('geometry-layer')).toBeNull();
});

it('cancels requests and suppresses late shapes when approved context is removed', async () => {
  const pending = deferred<Response>(); const fetchImpl = vi.fn<typeof fetch>().mockReturnValue(pending.promise);
  const { rerender, client, choose } = view(fetchImpl);
  await userEvent.click(screen.getByRole('button', { name: 'Load mapped records' }));
  expect(screen.getByText('Checking the service…')).toBeTruthy();
  rerender(<LocaleProvider><ServiceMapPanel onChooseData={choose} client={client} selectionScope="revised"/></LocaleProvider>);
  expect(fetchImpl.mock.calls[0][1]?.signal?.aborted).toBe(true);
  await act(async () => pending.resolve(reply(mapResult())));
  expect(screen.queryByTestId('geometry-layer')).toBeNull(); expect(screen.getByText('Waiting for an approved study area')).toBeTruthy();
});

it('allows cancellation and withholds shapes from non-completed results', async () => {
  const task = deferred<Response>(); const result = mapResult(); result.status = 'insufficient_evidence';
  const fetchImpl = vi.fn<typeof fetch>().mockReturnValueOnce(task.promise).mockResolvedValueOnce(reply(result)); view(fetchImpl);
  await userEvent.click(screen.getByRole('button', { name: 'Load mapped records' }));
  await userEvent.click(screen.getByRole('button', { name: 'Cancel request' })); await screen.findByText('Request cancelled.');
  await act(async () => task.resolve(reply(mapResult())));
  await userEvent.click(screen.getByRole('button', { name: 'Load mapped records' }));
  await screen.findByText('There is not enough evidence to support an answer.');
  await waitFor(() => expect(screen.queryByTestId('geometry-layer')).toBeNull());
});

it('localizes service map controls into Arabic with no English interface pairing', async () => {
  view(vi.fn<typeof fetch>().mockResolvedValue(reply(mapResult([]))), true, 'ar');
  await userEvent.click(screen.getByRole('button', { name: 'تحميل السجلات المكانية' }));
  await screen.findByText('لم تُرجع الخدمة سجلات لهذا الاختيار.');
  expect(screen.getByRole('heading', { name: 'خريطة الخدمة' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Service map' })).toBeNull();
});

it('clears displayed results when the data version, bounds or historical cohort changes', async () => {
  const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(reply(mapResult()));
  const { client, choose, rerender } = view(fetchImpl);
  await userEvent.click(screen.getByRole('button', { name: 'Load mapped records' })); await screen.findByTestId('geometry-layer');
  const revised = { ...selection, context: { ...selection.context, include_historical: true }, verifiedBounds: [[0, 0], [2, 2]] as typeof selection.verifiedBounds };
  rerender(<LocaleProvider><ServiceMapPanel selection={revised} onChooseData={choose} client={client}/></LocaleProvider>);
  expect(screen.queryByTestId('geometry-layer')).toBeNull();
  expect(screen.getByText('Historical evidence is included; it does not describe current conditions.')).toBeTruthy();
  expect(fetchImpl).toHaveBeenCalledOnce();
});
