// Synthetic test inputs only; no real corridor observations or identifiers.
import { record } from '../datasets/fixtures';
import { emptyDraft } from './model';
export const dataset = record();
export const draft = () => ({ ...emptyDraft(), kind: 'road' as const, origin: 'historical_document' as const, sourceId: 'TEST_SOURCE', sourceLocator: 'TEST_ONLY_PAGE_2' });
export const observationId = 'c038fb28-48bc-4f5d-9015-5ec6e8d09999';
