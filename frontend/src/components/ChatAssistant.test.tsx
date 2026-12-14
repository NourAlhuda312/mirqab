import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { LocaleProvider } from '../i18n';
import { createApiClient } from '../api/client';
import { ChatAssistant } from './ChatAssistant';
import { chatResult, context, deferred, errorReply, reply, requestId } from '../test/fixtures';

function view(fetchImpl: typeof fetch, props: Partial<Parameters<typeof ChatAssistant>[0]> = {}) {
  localStorage.setItem('mirqab.language', 'en');
  const client = createApiClient({ fetchImpl }); const onClose = vi.fn();
  const renderView = (extra = props) => <LocaleProvider><ChatAssistant open onClose={onClose} client={client} context={context} {...extra}/></LocaleProvider>;
  return { ...render(renderView()), client, onClose, renderView };
}
async function send(question = 'What data is available?') {
  const user = userEvent.setup(); await user.type(screen.getByRole('textbox', { name: 'Your question' }), question); await user.click(screen.getByRole('button', { name: 'Send question' }));
}

it('blocks analysis without approved context and never sends unconfigured identifiers', async () => {
  const fetchImpl = vi.fn<typeof fetch>(); view(fetchImpl, { context: undefined }); await send();
  await screen.findByText('Choose an approved dataset and study area before requesting an analysis.');
  expect(fetchImpl).not.toHaveBeenCalled(); expect(screen.queryByText('TEST_ONLY_ANSWER')).toBeNull();
});
it('shows localized unavailable feedback and a request reference for real 501 responses', async () => {
  const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(errorReply('NOT_IMPLEMENTED', 501, '<secret>')); view(fetchImpl); await send();
  await screen.findByText('This service is not implemented yet. No live result is available.');
  expect(screen.getByText(requestId)).toBeTruthy(); expect(screen.queryByText('<secret>')).toBeNull();
  expect(JSON.parse(String(fetchImpl.mock.calls[0][1]?.body))).toMatchObject({ ...context, language: 'en' });
});
it('uses the selected Arabic language for labels and requests', async () => {
  const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(errorReply('DATA_NOT_READY', 409));
  localStorage.setItem('mirqab.language', 'ar');
  render(<LocaleProvider><ChatAssistant open onClose={vi.fn()} client={createApiClient({ fetchImpl })} context={context}/></LocaleProvider>);
  await userEvent.type(screen.getByRole('textbox', { name: 'سؤالك' }), 'ما البيانات المتاحة؟'); await userEvent.click(screen.getByRole('button', { name: 'إرسال السؤال' }));
  await screen.findByText('البيانات المختارة غير جاهزة للتحليل.');
  expect(screen.getByRole('heading', { name: 'مساعد مرقاب' })).toBeTruthy();
  expect(JSON.parse(String(fetchImpl.mock.calls[0][1]?.body)).language).toBe('ar');
});
it('renders no_path as a distinct result and preserves literal source content safely', async () => {
  const payload = chatResult('<script>unsafe()</script>', 'no_path');
  payload.citations.push({ source_id: 'test', source_title: 'Source <b>literal</b>', locator: 'page 1', source_url: 'javascript:alert(1)', evidence_class: 'synthetic_test_only', observation_period_raw: null, publication_year: null });
  view(vi.fn<typeof fetch>().mockResolvedValue(reply(payload))); await send();
  await screen.findByText('No permitted route connects the selected locations.');
  expect(screen.getByText('<script>unsafe()</script>')).toBeTruthy();
  expect(screen.getByText(/Source <b>literal/)).toBeTruthy(); expect(document.querySelector('article script')).toBeNull(); expect(screen.queryByRole('link')).toBeNull();
});
it('rejects incomplete successful answers rather than displaying them', async () => {
  view(vi.fn<typeof fetch>().mockResolvedValue(reply({ data: { answer: 'UNVERIFIED' } }))); await send();
  await screen.findByText('The service returned an incomplete response. No verified result is available.'); expect(screen.queryByText('UNVERIFIED')).toBeNull();
});
it('cancels in-flight work and prevents duplicate submissions', async () => {
  const pending = deferred<Response>(); const fetchImpl = vi.fn<typeof fetch>().mockReturnValue(pending.promise); view(fetchImpl);
  await send(); fireEvent.submit(screen.getByRole('textbox', { name: 'Your question' }).closest('form')!);
  expect(fetchImpl).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole('button', { name: 'Cancel request' }));
  expect(fetchImpl.mock.calls[0][1]?.signal?.aborted).toBe(true); await screen.findByText('Request cancelled.');
  await act(async () => { pending.resolve(reply(chatResult('OLD_ANSWER'))); });
  expect(screen.queryByText('OLD_ANSWER')).toBeNull();
});
it('does not append an old answer after the selection changes', async () => {
  const pending = deferred<Response>(); const fetchImpl = vi.fn<typeof fetch>().mockReturnValue(pending.promise);
  const { rerender, renderView } = view(fetchImpl); await send();
  rerender(renderView({ context: { ...context, aoi_id: 'DIFFERENT_TEST_AOI' } }));
  await act(async () => { pending.resolve(reply(chatResult('STALE_ANSWER'))); });
  expect(screen.queryByText('STALE_ANSWER')).toBeNull(); expect(screen.getByRole('heading', { name: 'How can I help?' })).toBeTruthy();
});
it('closes with Escape/cancel and restores background scrolling', async () => {
  const { onClose, rerender, renderView } = view(vi.fn<typeof fetch>()); expect(document.body.style.overflow).toBe('hidden');
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true })); expect(onClose).toHaveBeenCalledTimes(1);
  rerender(renderView({ open: false })); expect(document.body.style.overflow).toBe('');
});

it('invalidates an answer when the outer dataset-selection scope changes', async () => {
  const pending = deferred<Response>(); const fetchImpl = vi.fn<typeof fetch>().mockReturnValue(pending.promise);
  const { rerender, renderView } = view(fetchImpl, { selectionScope: 'metadata-v1' }); await send();
  rerender(renderView({ selectionScope: 'metadata-v2' }));
  await act(async () => { pending.resolve(reply(chatResult('STALE_SELECTION_ANSWER'))); });
  expect(screen.queryByText('STALE_SELECTION_ANSWER')).toBeNull();
  expect(screen.getByRole('heading', { name: 'How can I help?' })).toBeTruthy();
});
