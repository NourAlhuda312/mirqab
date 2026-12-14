import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ChatAssistant } from '../../components/ChatAssistant';
import { createApiClient } from '../../api/client';
import { LocaleProvider } from '../../i18n';
import { chatResult, context, deferred, errorReply, reply } from '../../test/fixtures';
import { evidenceResult } from './fixtures';

function view(fetchImpl: typeof fetch) {
  localStorage.setItem('mirqab.language', 'en');
  const client = createApiClient({ fetchImpl });
  const renderView = (scope = 'TEST_ONLY_SCOPE') => <LocaleProvider><ChatAssistant open onClose={vi.fn()} client={client} context={context} selectionScope={scope}/></LocaleProvider>;
  return { ...render(renderView()), renderView };
}
async function send(text = 'TEST_ONLY_QUESTION') {
  await userEvent.type(screen.getByRole('textbox', { name: 'Your question' }), text);
  await userEvent.click(screen.getByRole('button', { name: 'Send question' }));
}
it('attaches citations, warnings and provenance to their own answer, never the next message', async () => {
  const second = chatResult('TEST_ONLY_SECOND_ANSWER'); second.warnings = ['TEST_ONLY_SECOND_WARNING'];
  const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(reply(evidenceResult())).mockResolvedValueOnce(reply(second));
  view(fetchImpl); await send(); await screen.findByText('TEST_ONLY_CITED_ANSWER'); await send('TEST_ONLY_SECOND_QUESTION'); await screen.findByText('TEST_ONLY_SECOND_ANSWER');
  const firstArticle = screen.getByText('TEST_ONLY_CITED_ANSWER').closest('article')!;
  const secondArticle = screen.getByText('TEST_ONLY_SECOND_ANSWER').closest('article')!;
  expect(within(firstArticle).getByText('TEST_ONLY_SOURCE_2018')).toBeTruthy(); expect(within(secondArticle).queryByText('TEST_ONLY_SOURCE_2018')).toBeNull();
  expect(within(secondArticle).getByText('TEST_ONLY_SECOND_WARNING')).toBeTruthy();
  await userEvent.click(within(firstArticle).getByText('Result provenance'));
  expect(within(firstArticle).getByText('TEST_ONLY_CORPUS_V3')).toBeTruthy();
});
it('rejects complete responses from a different dataset version before exposing their evidence', async () => {
  const response = evidenceResult(); response.provenance.dataset_version = 'TEST_ONLY_WRONG_DATASET';
  view(vi.fn<typeof fetch>().mockResolvedValue(reply(response))); await send();
  await screen.findByText('The service returned an incomplete response. No verified result is available.');
  expect(screen.queryByText('TEST_ONLY_CITED_ANSWER')).toBeNull(); expect(screen.queryByText('TEST_ONLY_SOURCE_2018')).toBeNull(); expect(screen.queryByText('Result provenance')).toBeNull();
});
it('clears expanded source/provenance sections after a selection change', async () => {
  const { rerender, renderView } = view(vi.fn<typeof fetch>().mockResolvedValue(reply(evidenceResult()))); await send(); await screen.findByText('TEST_ONLY_CITED_ANSWER');
  await userEvent.click(screen.getByText('Result provenance')); await userEvent.click(screen.getByText('Records in this response'));
  rerender(renderView('TEST_ONLY_REVISED_SCOPE'));
  expect(screen.queryByText('TEST_ONLY_CORPUS_V3')).toBeNull(); expect(screen.queryByText('TEST_ONLY_UNLOCATED')).toBeNull(); expect(screen.queryByText('TEST_ONLY_SOURCE_2018')).toBeNull();
  expect(screen.getByRole('heading', { name: 'How can I help?' })).toBeTruthy();
});
it.each(['no_path', 'insufficient_evidence'] as const)('keeps evidence visible for the domain outcome %s', async status => {
  const response = evidenceResult(); response.status = status;
  view(vi.fn<typeof fetch>().mockResolvedValue(reply(response))); await send();
  await screen.findByText(status === 'no_path' ? 'No permitted route connects the selected locations.' : 'There is not enough evidence to support an answer.');
  expect(screen.getByText('TEST_ONLY_SOURCE_2018')).toBeTruthy(); expect(screen.getByText('Result provenance')).toBeTruthy();
});
it('does not fabricate citations or provenance for a provider error', async () => {
  view(vi.fn<typeof fetch>().mockResolvedValue(errorReply('PROVIDER_UNAVAILABLE', 503))); await send();
  await screen.findByText('The answer service is temporarily unavailable. Try again later.');
  expect(screen.queryByText('Result provenance')).toBeNull(); expect(screen.queryByRole('heading', { name: 'Sources' })).toBeNull();
});
it('does not expose a late citation or warning after a pending request is cancelled', async () => {
  const pending = deferred<Response>(); view(vi.fn<typeof fetch>().mockReturnValue(pending.promise)); await send();
  await userEvent.click(screen.getByRole('button', { name: 'Cancel request' }));
  await act(async () => pending.resolve(reply(evidenceResult())));
  expect(screen.queryByText('TEST_ONLY_SOURCE_2018')).toBeNull(); expect(screen.queryByText('Result provenance')).toBeNull();
});
it('labels empty answer text without filling it with an invented answer', async () => {
  view(vi.fn<typeof fetch>().mockResolvedValue(reply(chatResult('')))); await send();
  await screen.findByText('No answer text was returned.');
  expect(screen.getByText('No source references were returned. This answer cannot be checked against cited evidence.')).toBeTruthy();
});
