import { ApiError } from '../../api/client';
import type { OperationOutput } from '../../api/client';

export type DatasetCatalog = OperationOutput<'list_datasets'>;
export type DatasetRecord = DatasetCatalog['datasets'][number];

/** ID/version pairs must be unambiguous for an explicit user selection. */
export function validateCatalog(value: DatasetCatalog): DatasetCatalog {
  const seen = new Set<string>();
  for (const record of value.datasets) {
    const key = JSON.stringify([record.dataset_id, record.version]);
    if (!record.dataset_id.trim() || !record.version.trim() || record.dataset_id.trim() === 'unconfigured' || record.version.trim() === 'unconfigured' || seen.has(key)) throw new ApiError('INVALID_RESPONSE', { requestId: value.request_id });
    seen.add(key);
  }
  return value;
}

export const evidenceLabel: Record<DatasetRecord['state'], string> = {
  not_acquired: 'Not acquired', provisional: 'Provisional', historical: 'Historical', verified_current: 'Verified current',
  simulation: 'Simulation · no field survey',
};

/** Metadata alone cannot approve a spatial extent or create an analysis context. */
export function readinessMessage(record: DatasetRecord | undefined, includeHistorical: boolean): string {
  if (!record) return 'Choose a dataset and version to inspect its availability.';
  if (record.state === 'not_acquired') return 'This dataset has not been acquired yet.';
  if (record.state === 'provisional') return 'These records still need verification.';
  if (record.state === 'historical' && !includeHistorical) return 'Historical evidence is excluded until you explicitly include it.';
  return 'Analysis is waiting for an approved study area.';
}
