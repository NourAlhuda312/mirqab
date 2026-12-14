import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createApiClient } from '../../api/client';
import { LocaleProvider } from '../../i18n';
import { deferred, errorReply, reply, requestId } from '../../test/fixtures';
import { dataset } from './fixtures';
import { ObservationJourney } from './ObservationJourney';

function view(fetchImpl: typeof fetch, selected = true, language = 'en') {
  localStorage.setItem('mirqab.language', language);
  const client = createApiClient({ fetchImpl }); const choose = vi.fn();
  const props = { client, dataset: selected ? dataset : undefined, selectionScope: 'TEST_ONLY_SCOPE', active: true, onChooseData: choose };
  return { ...render(<LocaleProvider><ObservationJourney {...props}/></LocaleProvider>), props, choose };
}
async function firstStop() {
  await userEvent.click(screen.getByRole('radio', { name: /^Road/ }));
  await userEvent.type(screen.getByLabelText('Road or place name'), 'TEST_ONLY_ROAD');
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
}
async function evidence(origin: 'field' | 'document' = 'document', selected = true) {
  await userEvent.click(screen.getByRole('radio', { name: origin === 'field' ? /^Field visit/ : /^Historical document/ }));
  if (selected) await userEvent.selectOptions(screen.getByLabelText('Source identifier'), 'TEST_SOURCE');
  await userEvent.type(screen.getByLabelText('Source location'), 'TEST_ONLY_PAGE_2');
}
async function review() { await firstStop(); await evidence(); await userEvent.click(screen.getByRole('button', { name: 'Continue' })); }
const success = vi.fn<typeof fetch>(async (_url, init) => reply({ request_id: requestId, observation_id: JSON.parse(String(init?.body)).observation_id, state: 'pending_review' }));

it('shows inline validation before advancing and updates the card from actual input', async () => {
  view(vi.fn<typeof fetch>());
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByText('Choose a road or a sidewalk.')).toBeTruthy();
  await firstStop();
  const card = screen.getByRole('complementary', { name: 'Your observation card' });
  expect(within(card).getByText('TEST_ONLY_ROAD')).toBeTruthy(); expect(within(card).getByText('Road observation')).toBeTruthy();
});
it('retains source wording, stages and unknowns when returning to edit', async () => {
  view(vi.fn<typeof fetch>()); await review();
  expect(screen.getByRole('heading', { name: 'One last look before it goes.' })).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Edit evidence' }));
  expect((screen.getByLabelText('Source location') as HTMLInputElement).value).toBe('TEST_ONLY_PAGE_2');
  expect((screen.getByLabelText('Date precision') as HTMLSelectElement).value).toBe('unknown');
});
it('blocks field-note submission instead of assigning verified_current to a new report', async () => {
  const fetchImpl = vi.fn<typeof fetch>(); view(fetchImpl); await firstStop(); await evidence('field');
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByText('Field-note submission is being prepared. You can review this draft without sending it.')).toBeTruthy();
  expect((screen.getByRole('button', { name: 'Send for review' }) as HTMLButtonElement).disabled).toBe(true);
  expect(fetchImpl).not.toHaveBeenCalled();
});
it('allows drafting without metadata but gates sending until a dataset and source are selected', async () => {
  const fetchImpl = vi.fn<typeof fetch>(); const { choose } = view(fetchImpl, false); await firstStop(); await evidence('document', false);
  await userEvent.click(screen.getByRole('button', { name: 'Choose data version' })); expect(choose).toHaveBeenCalledOnce();
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByText('Select an available dataset version in Settings before sending.')).toBeTruthy(); expect(fetchImpl).not.toHaveBeenCalled();
});
it('keeps a half coordinate pair on its field with an accessible error', async () => {
  view(vi.fn<typeof fetch>()); await firstStop(); await evidence();
  await userEvent.type(screen.getByLabelText('Latitude'), '0');
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByText('Enter both coordinates, or leave both unknown.')).toBeTruthy();
  expect(screen.getByLabelText('Longitude').getAttribute('aria-invalid')).toBe('true');
  expect(screen.queryByRole('button', { name: 'Send for review' })).toBeNull();
});
it('makes a canonical real request and announces pending review only after matching service confirmation', async () => {
  success.mockClear(); view(success); await review();
  expect(screen.queryByText('Sent for review')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Send for review' }));
  await screen.findByText('Sent for review');
  const [url, init] = success.mock.calls[0]; const body = JSON.parse(String(init?.body));
  expect(String(url)).toMatch(/\/v1\/observations$/); expect(body.dataset_id).toBe(dataset.dataset_id);
  expect(body.verification_status).toBe('historical_documented_unmatched'); expect(body.latitude).toBeNull(); expect(body.reviewer).toBeNull();
  expect((screen.getByRole('button', { name: 'Edit observation' }) as HTMLButtonElement).disabled).toBe(true);
  await userEvent.click(screen.getByRole('button', { name: 'Add another observation' }));
  expect((screen.getByLabelText('Road or place name') as HTMLInputElement).value).toBe('');
});
it('keeps the draft and its ID on a real 501 response without announcing success', async () => {
  const fetchImpl = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(errorReply('NOT_IMPLEMENTED', 501)));
  view(fetchImpl); await review(); await userEvent.click(screen.getByRole('button', { name: 'Send for review' }));
  await screen.findByText('This service is not implemented yet. No live result is available.');
  expect(screen.queryByText('Sent for review')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Send for review' }));
  expect(fetchImpl).toHaveBeenCalledTimes(2);
  expect(JSON.parse(String(fetchImpl.mock.calls[0][1]?.body)).observation_id).toBe(JSON.parse(String(fetchImpl.mock.calls[1][1]?.body)).observation_id);
});
it('rejects a receipt for a different record and a response claiming verified state', async () => {
  const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(reply({ request_id: requestId, observation_id: 'TEST_ONLY_WRONG_RECORD', state: 'pending_review' }))
    .mockImplementationOnce(async (_url, init) => reply({ request_id: requestId, observation_id: JSON.parse(String(init?.body)).observation_id, state: 'verified_current' }));
  view(fetchImpl); await review(); await userEvent.click(screen.getByRole('button', { name: 'Send for review' }));
  await screen.findByText('The service returned an incomplete response. No verified result is available.');
  await userEvent.click(screen.getByRole('button', { name: 'Send for review' }));
  await screen.findByText('The service returned an incomplete response. No verified result is available.');
  expect(screen.queryByText('Sent for review')).toBeNull();
});
it('prevents duplicate submits, cancels on navigation and suppresses late acknowledgments', async () => {
  const task = deferred<Response>(); const fetchImpl = vi.fn<typeof fetch>().mockReturnValue(task.promise);
  const { rerender, props } = view(fetchImpl); await review();
  const send = screen.getByRole('button', { name: 'Send for review' }); fireEvent.click(send); fireEvent.click(send);
  expect(fetchImpl).toHaveBeenCalledOnce();
  rerender(<LocaleProvider><ObservationJourney {...props} active={false}/></LocaleProvider>);
  expect(fetchImpl.mock.calls[0][1]?.signal?.aborted).toBe(true);
  const id = JSON.parse(String(fetchImpl.mock.calls[0][1]?.body)).observation_id;
  await act(async () => task.resolve(reply({ request_id: requestId, observation_id: id, state: 'pending_review' })));
  expect(screen.queryByText('Sent for review')).toBeNull();
});
it('invalidates old submissions and source selection when the dataset version changes', async () => {
  const task = deferred<Response>(); const fetchImpl = vi.fn<typeof fetch>().mockReturnValue(task.promise);
  const { rerender, props } = view(fetchImpl); await review(); await userEvent.click(screen.getByRole('button', { name: 'Send for review' }));
  rerender(<LocaleProvider><ObservationJourney {...props} dataset={{ ...dataset, version: 'TEST_ONLY_V2' }} selectionScope="TEST_ONLY_CHANGED"/></LocaleProvider>);
  expect(fetchImpl.mock.calls[0][1]?.signal?.aborted).toBe(true);
  expect((screen.getByRole('button', { name: 'Send for review' }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText('A stopped or failed request does not prove that nothing was stored. This draft keeps the same record ID; check receipt before creating another copy.')).toBeTruthy();
});
it('keeps a received record locked when navigating away and back', async () => {
  const fetchImpl = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => reply({ request_id: requestId, observation_id: JSON.parse(String(init?.body)).observation_id, state: 'pending_review' }));
  const { rerender, props } = view(fetchImpl); await review(); await userEvent.click(screen.getByRole('button', { name: 'Send for review' })); await screen.findByText('Sent for review');
  rerender(<LocaleProvider><ObservationJourney {...props} active={false}/></LocaleProvider>);
  rerender(<LocaleProvider><ObservationJourney {...props}/></LocaleProvider>);
  expect(screen.getByText('Sent for review')).toBeTruthy(); expect(screen.queryByRole('button', { name: 'Send for review' })).toBeNull();
});
it('localizes the journey while retaining user-entered original text', async () => {
  view(vi.fn<typeof fetch>(), false, 'ar');
  expect(screen.getByRole('heading', { name: 'تفاصيل صغيرة. شوارع أفضل.' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'تشققات' })).toBeTruthy(); expect(screen.getByRole('button', { name: 'تآكل السطح' })).toBeTruthy();
  await userEvent.click(screen.getByRole('radio', { name: /^رصيف/ }));
  await userEvent.type(screen.getByLabelText('اسم الطريق أو المكان'), 'TEST_ONLY_ORIGINAL_NAME');
  expect(within(screen.getByRole('complementary', { name: 'بطاقة ملاحظتك' })).getByText('TEST_ONLY_ORIGINAL_NAME')).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Small details. Better streets.' })).toBeNull();
});
