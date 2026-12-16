import type { ApiError } from '../api/client';
import type { RequestState } from '../api/requestState';
import { useLocale } from '../i18n';

export function errorMessage(error: ApiError): string {
  switch (error.code) {
    case 'AUTH_REQUIRED': return 'Reviewer access key is missing or incorrect.';
    case 'CONFLICT': return 'This report already has a final decision. Refresh to view it.';
    case 'NOT_IMPLEMENTED': return 'This service is not implemented yet. No live result is available.';
    case 'SELECTION_REQUIRED': return 'Choose an approved dataset and study area before requesting an analysis.';
    case 'DATA_NOT_READY': return 'The selected data is not ready for analysis.';
    case 'PROVIDER_UNAVAILABLE': return 'The answer service is temporarily unavailable. Try again later.';
    case 'INSUFFICIENT_EVIDENCE': return 'There is not enough evidence to support an answer.';
    case 'INVALID_REQUEST': case 'INVALID_ARGUMENT': return 'Check the question and selected data, then try again.';
    case 'INVALID_RESPONSE': return 'The service returned an incomplete response. No verified result is available.';
    case 'TIMEOUT': return 'The request timed out. Check the service and try again.';
    case 'NETWORK_ERROR': return 'Could not connect to the server. Start the API and try again.';
    case 'NOT_FOUND': return 'The requested data could not be found.';
    case 'CANCELLED': return 'Request cancelled.';
    default: return 'The request could not be completed. Check the service and try again.';
  }
}

export function RequestFeedback<T>({ state, className }: { state: RequestState<T>; className?: string }) {
  const { t } = useLocale();
  if (state.status === 'idle' || state.status === 'success') return null;
  let text: string;
  if ('error' in state) text = errorMessage(state.error);
  else switch (state.status) {
    case 'loading': text = 'Checking the service…'; break;
    case 'empty': text = 'No records were returned for this selection.'; break;
    case 'no_path': text = 'No permitted route connects the selected locations.'; break;
    case 'insufficient_evidence': text = 'There is not enough evidence to support an answer.'; break;
    default: text = 'Request cancelled.';
  }
  return <div role={'error' in state ? 'alert' : 'status'} className={className}>
    <p>{t(text)}</p>
    {'error' in state && state.error.requestId && <p className="mt-2 break-all text-xs opacity-75">{t('Request reference')}: <bdi>{state.error.requestId}</bdi></p>}
  </div>;
}
