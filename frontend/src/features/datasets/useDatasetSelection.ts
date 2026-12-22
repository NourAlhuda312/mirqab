import { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient, ApiError } from '../../api/client';
import type { ApiClient, OperationOutput } from '../../api/client';
import type { ReviewedMapSelection, VerifiedBounds } from '../map/model';
import { useApiRequest } from '../../hooks/useApiRequest';
import { validateCatalog } from './model';
import type { DatasetCatalog, DatasetRecord } from './model';

const empty: DatasetRecord[] = [];

export function useDatasetSelection(client: ApiClient = apiClient, autoStart=false) {
  const manual=useRef(false);
  const request = useApiRequest<DatasetCatalog>('dataset-catalog');
  const [datasetId, setDatasetId] = useState('');
  const [version, setVersion] = useState('');
  const [includeHistorical, setIncludeHistorical] = useState(false);
  const [revision, setRevision] = useState(0);
  const [aoiId,setAoiId]=useState('');
  const { run } = request;
  const records = 'data' in request.state ? request.state.data.datasets : empty;
  const datasetIds = [...new Set(records.map(record => record.dataset_id))];
  const versions = records.filter(record => record.dataset_id === datasetId).map(record => record.version);
  const selected = records.find(record => record.dataset_id === datasetId && record.version === version);
  const metadata=useApiRequest<OperationOutput<'describe_workspace'>>(JSON.stringify([revision,datasetId,version,request.state.status]));
  const {run:runMetadata}=metadata;
  const workspace=metadata.state.status==='success' ? metadata.state.data : undefined;
  const areas=workspace?.areas ?? [];
  const area=areas.find(value=>value.aoi_id===aoiId);
  useEffect(()=>{setAoiId('');},[datasetId,version,revision]);
  useEffect(()=>{
    if(!selected) return;
    void runMetadata(async signal=>{
      const value=await client.request('describe_workspace',{dataset_version:selected.version},{signal,cache:'no-store'});
      if(value.dataset_id!==selected.dataset_id || value.dataset_version!==selected.version) throw new ApiError('INVALID_RESPONSE');
      return value;
    });
  },[client,runMetadata,selected,revision]);

  const load = useCallback(() => {
    setRevision(value => value + 1);
    return run(async signal => validateCatalog(await client.request('list_datasets', undefined, { signal, cache: 'no-store' })));
  }, [client, run]);
  useEffect(()=>{if(autoStart && request.state.status==='idle')void load();},[autoStart,request.state.status,load]);
  useEffect(()=>{
    if(!autoStart||manual.current||datasetId)return;
    const preferred=records.find(record=>record.dataset_id==='simulation'&&record.state==='simulation');
    if(preferred){setDatasetId(preferred.dataset_id);setVersion(preferred.version);}
  },[autoStart,records,datasetId]);
  useEffect(()=>{
    if(autoStart&&!manual.current&&!aoiId&&areas.length)setAoiId(areas[0].aoi_id);
  },[autoStart,areas,aoiId]);

  // Preserve an explicit choice only while that exact ID/version remains in a valid catalogue.
  useEffect(() => {
    if (request.state.status !== 'success' && request.state.status !== 'empty') return;
    if (datasetId && !records.some(record => record.dataset_id === datasetId)) {
      setDatasetId(''); setVersion(''); setIncludeHistorical(false);
    } else if (version && !selected) { setVersion(''); setIncludeHistorical(false); }
  }, [records, datasetId, version, selected, request.state.status]);

  function chooseDataset(id: string) {
    manual.current=true;
    setDatasetId(datasetIds.includes(id) ? id : ''); setVersion(''); setIncludeHistorical(false);
  }
  function chooseVersion(value: string) {
    manual.current=true;
    setVersion(versions.includes(value) ? value : ''); setIncludeHistorical(false);
  }
  const ready=Boolean(selected && area && (selected.state!=='historical' || includeHistorical));
  const mapSelection:ReviewedMapSelection|undefined=ready && area ? {
    context:{dataset_version:version,aoi_id:area.aoi_id,include_historical:includeHistorical},
    verifiedBounds:area.bounds as VerifiedBounds,
  }:undefined;
  const scope = JSON.stringify([revision, datasetId, version, selected?.state, includeHistorical, aoiId, area?.version, request.state.status]);
  return { state: request.state, load, datasetIds, versions, datasetId, version, selected, chooseDataset, chooseVersion, includeHistorical, setIncludeHistorical,
    workspace,workspaceState:metadata.state,areas,aoiId,chooseArea:setAoiId,mapSelection,
    chatContext:mapSelection?.context,analysisReady:ready,scope };
}

export type DatasetSelection = ReturnType<typeof useDatasetSelection>;
