// Test-only metadata, imported exclusively by tests. No geometry or real observations.
import type { DatasetCatalog, DatasetRecord } from './model';
import { requestId } from '../../test/fixtures';

export function record(overrides: Partial<DatasetRecord> = {}): DatasetRecord {
  return { dataset_id: 'TEST_DATA_A', version: 'v1', state: 'historical', record_count: null, source_ids: ['TEST_SOURCE'], ...overrides };
}
export function catalog(...datasets: DatasetRecord[]): DatasetCatalog { return { request_id: requestId, datasets }; }
