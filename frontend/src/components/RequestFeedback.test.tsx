import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { LocaleProvider } from '../i18n';
import { ApiError } from '../api/client';
import { RequestFeedback } from './RequestFeedback';
import type { RequestState } from '../api/requestState';

it.each([
  [{ status: 'loading' }, 'Checking the service…'],
  [{ status: 'empty', data: [] }, 'No records were returned for this selection.'],
  [{ status: 'no_path', data: {} }, 'No permitted route connects the selected locations.'],
  [{ status: 'insufficient_evidence', data: {} }, 'There is not enough evidence to support an answer.'],
  [{ status: 'error', error: new ApiError('NETWORK_ERROR') }, 'Could not connect to the server. Start the API and try again.'],
  [{ status: 'error', error: new ApiError('TIMEOUT') }, 'The request timed out. Check the service and try again.'],
  [{ status: 'unavailable', error: new ApiError('PROVIDER_UNAVAILABLE') }, 'The answer service is temporarily unavailable. Try again later.'],
] as const)('renders an explicit %s state without a fake metric or raw backend message', (state, message) => {
  localStorage.setItem('mirqab.language', 'en');
  render(<LocaleProvider><RequestFeedback state={state as RequestState<unknown>}/></LocaleProvider>);
  expect(screen.getByText(message)).toBeTruthy(); expect(screen.queryByText('0 issues')).toBeNull();
});
it('does not render an idle or successful feedback banner', () => {
  const { container, rerender } = render(<LocaleProvider><RequestFeedback state={{ status: 'idle' }}/></LocaleProvider>);
  expect(container.textContent).toBe('');
  rerender(<LocaleProvider><RequestFeedback state={{ status: 'success', data: [] }}/></LocaleProvider>);
  expect(container.textContent).toBe('');
});
