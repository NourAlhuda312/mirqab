// Test-only metadata, imported exclusively by tests. No geometry or real observations.
import type { DatasetCatalog, DatasetRecord } from './model';
import { requestId } from '../../test/fixtures';
import type { OperationOutput } from '../../api/client';

export function record(overrides: Partial<DatasetRecord> = {}): DatasetRecord {
  return { dataset_id: 'TEST_DATA_A', version: 'v1', state: 'historical', record_count: null, source_ids: ['TEST_SOURCE'], ...overrides };
}
export function catalog(...datasets: DatasetRecord[]): DatasetCatalog { return { request_id: requestId, datasets }; }
export function workspace(selected=record()):OperationOutput<'describe_workspace'> {
  return {request_id:requestId,dataset_id:selected.dataset_id,dataset_version:selected.version,
          areas:[],networks:[],observations:[],counts:{assets:0,observations:0,pending:0,historical_assessments:0},warnings:[]};
}
