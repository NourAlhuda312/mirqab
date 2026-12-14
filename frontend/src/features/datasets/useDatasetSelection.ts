import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import type { ApiClient } from '../../api/client';
import { useApiRequest } from '../../hooks/useApiRequest';
import { validateCatalog } from './model';
import type { DatasetCatalog, DatasetRecord } from './model';

const empty: DatasetRecord[] = [];

export function useDatasetSelection(client: ApiClient = apiClient) {
  const request = useApiRequest<DatasetCatalog>('dataset-catalog');
  const [datasetId, setDatasetId] = useState('');
  const [version, setVersion] = useState('');
  const [includeHistorical, setIncludeHistorical] = useState(false);
  const [revision, setRevision] = useState(0);
  const { run } = request;
  const records = 'data' in request.state ? request.state.data.datasets : empty;
  const datasetIds = [...new Set(records.map(record => record.dataset_id))];
  const versions = records.filter(record => record.dataset_id === datasetId).map(record => record.version);
  const selected = records.find(record => record.dataset_id === datasetId && record.version === version);

  const load = useCallback(() => {
    setRevision(value => value + 1);
    return run(async signal => validateCatalog(await client.request('list_datasets', undefined, { signal, cache: 'no-store' })));
  }, [client, run]);

  // Preserve an explicit choice only while that exact ID/version remains in a valid catalogue.
  useEffect(() => {
    if (request.state.status !== 'success' && request.state.status !== 'empty') return;
    if (datasetId && !records.some(record => record.dataset_id === datasetId)) {
      setDatasetId(''); setVersion(''); setIncludeHistorical(false);
    } else if (version && !selected) { setVersion(''); setIncludeHistorical(false); }
  }, [records, datasetId, version, selected, request.state.status]);

  function chooseDataset(id: string) {
    setDatasetId(datasetIds.includes(id) ? id : ''); setVersion(''); setIncludeHistorical(false);
  }
  function chooseVersion(value: string) {
    setVersion(versions.includes(value) ? value : ''); setIncludeHistorical(false);
  }
  const scope = JSON.stringify([revision, datasetId, version, selected?.state, includeHistorical, request.state.status]);
  return { state: request.state, load, datasetIds, versions, datasetId, version, selected, chooseDataset, chooseVersion, includeHistorical, setIncludeHistorical,
    // No AOI service/model exists yet. Never manufacture a context from dataset metadata.
    analysisReady: false as const, scope };
}

export type DatasetSelection = ReturnType<typeof useDatasetSelection>;
