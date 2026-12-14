import { lazy, Suspense } from 'react';
import { apiClient, ApiError } from '../../api/client';
import type { ApiClient } from '../../api/client';
import { useApiRequest } from '../../hooks/useApiRequest';
import { useLocale } from '../../i18n';
import { RequestFeedback } from '../../components/RequestFeedback';
import { prepareMap, usableSelection } from './model';
import type { MapResult, PreparedMap, ReviewedMapSelection } from './model';

const MapPanel = lazy(() => import('../../components/MapPanel'));
const button = 'min-h-11 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-forest hover:bg-[#eef2ec] disabled:cursor-not-allowed disabled:opacity-50';
type MapViewResult = MapResult & { prepared: PreparedMap };

export function ServiceMapPanel({ selection, selectionScope = '', onChooseData, client = apiClient }: {
  selection?: ReviewedMapSelection; selectionScope?: string; onChooseData: () => void; client?: ApiClient;
}) {
  const { t } = useLocale();
  const ready = usableSelection(selection);
  const scope = JSON.stringify([selectionScope, selection]);
  const { state, run, cancel } = useApiRequest<MapViewResult>(scope);
  const result = 'data' in state && state.data.status === 'completed' ? state.data : undefined;
  const load = () => {
    if (!ready) return;
    void run(async signal => {
      const response = await client.request('search_assets', { ...selection.context, limit: 200 }, { signal, cache: 'no-store' });
      if (response.provenance.dataset_version !== selection.context.dataset_version) throw new ApiError('INVALID_RESPONSE', { requestId: response.request_id });
      return { ...response, prepared: prepareMap(response) };
    });
  };

  return <section aria-label={t('Service map')} className="rounded-2xl border border-line bg-white p-4 shadow-[0_2px_5px_#233b3106] sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold text-forest">{t('Service map')}</h2>
      <div className="flex flex-wrap gap-2"><button className={button} onClick={onChooseData}>{t('Data selection')}</button>
        <button className={button} disabled={!ready || state.status === 'loading'} onClick={load}>{t('Load mapped records')}</button>
        {state.status === 'loading' && <button className={button} onClick={cancel}>{t('Cancel request')}</button>}</div></div>
    {!ready ? <div role="status" className="my-4 rounded-xl bg-[#f3f5ee] p-6 text-sm leading-7 text-muted">
      <h3 className="font-bold text-forest">{t('Waiting for an approved study area')}</h3>
      <p>{t('Choose a data version in Settings. A reviewed study area and its bounds are still required before this map can load records.')}</p>
      <p>{t('No sample locations are used in this view.')}</p>
    </div> : <div className="my-4 text-sm text-muted"><p>{t('Dataset version')}: <bdi>{selection.context.dataset_version}</bdi> · {t('Study area')}: <bdi>{selection.context.aoi_id}</bdi></p>
      <p>{t(selection.context.include_historical ? 'Historical evidence is included; it does not describe current conditions.' : 'Historical evidence is excluded.')}</p></div>}
    <RequestFeedback state={state} className="my-4 rounded-xl border border-line bg-cream p-4 text-sm text-forest"/>
    {ready && result && <div className="space-y-4">
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
        <p>{t('Mapped records')}: <b>{result.prepared.collection.features.length}</b></p>
        <p>{t('Records without a location')}: <b>{result.prepared.unlocatedIds.length}</b></p>
        <p>{t('Geometry unavailable')}: <b>{result.prepared.rejectedIds.length}</b></p>
      </div>
      {result.prepared.collection.features.length > 0 && <Suspense fallback={<p role="status">{t('Opening map…')}</p>}>
        <MapPanel key={JSON.stringify([scope, result.request_id])} data={result.prepared} bounds={selection.verifiedBounds}/>
      </Suspense>}
      <p className="text-xs leading-6 text-muted">{t('Geometry is displayed as returned by the service. Display checks do not verify its location or current condition. No basemap is configured.')}</p>
      {result.data.next_cursor !== null && <p role="note" className="rounded-lg bg-[#fbf4e2] p-3 text-sm text-[#695329]">{t('Only part of the result was returned. Loading further pages is not available yet.')}</p>}
      {(result.prepared.unlocatedIds.length > 0 || result.prepared.rejectedIds.length > 0) && <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-start text-sm"><caption className="p-3 text-start font-bold text-forest">{t('Records not shown on the map')}</caption>
          <thead className="bg-cream"><tr><th scope="col" className="p-3 text-start">{t('Record ID')}</th><th scope="col" className="p-3 text-start">{t('Display status')}</th></tr></thead>
          <tbody>{[...result.prepared.unlocatedIds.map(id => [id, 'No approved location']), ...result.prepared.rejectedIds.map(id => [id, 'Geometry cannot be displayed'])].map(([id, label]) => <tr key={id} className="border-t border-line"><td className="max-w-48 break-all p-3"><bdi>{id}</bdi></td><td className="p-3">{t(label)}</td></tr>)}</tbody>
        </table></div>}
      {result.warnings.length > 0 && <div className="text-sm"><h3 className="font-bold">{t('Source warnings')}</h3><ul className="list-inside list-disc space-y-1">{result.warnings.map((warning, i) => <li key={i} dir="auto">{warning}</li>)}</ul></div>}
      <p className="break-all text-xs text-muted">{t('Request reference')}: <bdi>{result.request_id}</bdi></p>
      {result.citations.length > 0 && <p className="break-all text-xs text-muted">{t('Source references')}: {result.citations.map((citation, i) => <bdi key={i} className="me-3">{citation.source_id}</bdi>)}</p>}
    </div>}
  </section>;
}
