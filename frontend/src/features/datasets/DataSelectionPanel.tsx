import { useEffect } from 'react';
import { RequestFeedback } from '../../components/RequestFeedback';
import { useLocale } from '../../i18n';
import { evidenceLabel, readinessMessage } from './model';
import type { DatasetSelection } from './useDatasetSelection';

export function DataSelectionPanel({ selection }: { selection: DatasetSelection }) {
  const { t } = useLocale();
  const { state, load, selected } = selection;
  useEffect(() => { if (state.status === 'idle') void load(); }, [state.status, load]);
  const loading = state.status === 'loading';
  const valid = state.status === 'success' || state.status === 'empty';
  const readiness = loading || state.status === 'idle' ? 'Checking source availability.'
    : state.status === 'empty' ? 'No datasets are available from this service.'
    : !valid ? 'Dataset selection is waiting for the source service.'
    : readinessMessage(selected, selection.includeHistorical);
  const selectClass = 'min-h-11 min-w-0 w-full rounded-lg border border-line bg-white px-3 text-sm font-normal disabled:bg-cream disabled:text-muted';
  return <section aria-labelledby="data-selection-heading" className="max-w-2xl rounded-2xl border border-line bg-white p-5 shadow-[0_2px_5px_#233b3106]">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="data-selection-heading" className="font-bold text-forest">{t('Data selection')}</h2><button type="button" onClick={() => void load()} disabled={loading} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold text-forest disabled:opacity-50">{t(loading ? 'Refreshing data sources…' : 'Refresh data sources')}</button></div>
    <p className="mt-2 text-sm leading-6 text-muted">{t('Research settings for analysis and source entry. Public reporting opens the project map automatically.')}</p>
    <RequestFeedback state={state} className="mt-4 rounded-lg bg-cream p-3 text-sm leading-6 text-muted"/>
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      <label className="grid gap-1.5 text-sm font-semibold text-forest">{t('Dataset')}<select aria-label={t('Dataset')} className={selectClass} disabled={!valid || !selection.datasetIds.length} value={valid ? selection.datasetId : ''} onChange={event => selection.chooseDataset(event.target.value)}><option value="">{t('Choose a dataset…')}</option>{selection.datasetIds.map(id => <option key={id} value={id}>{id}</option>)}</select></label>
      <label className="grid gap-1.5 text-sm font-semibold text-forest">{t('Dataset version')}<select aria-label={t('Dataset version')} className={selectClass} disabled={!valid || !selection.datasetId || !selection.versions.length} value={valid ? selection.version : ''} onChange={event => selection.chooseVersion(event.target.value)}><option value="">{t('Choose a version…')}</option>{selection.versions.map(version => <option key={version} value={version}>{version}</option>)}</select></label>
    </div>
    {selected && <dl className="mt-4 grid gap-3 rounded-xl border border-line bg-cream p-3 text-sm sm:grid-cols-2">
      <div><dt className="text-muted">{t('Evidence status')}</dt><dd className="mt-1 font-semibold text-forest">{t(evidenceLabel[selected.state])}</dd></div>
      <div><dt className="text-muted">{t('Dataset records')}</dt><dd className="mt-1 font-semibold text-forest">{selected.record_count === null ? t('Unknown') : selected.record_count}</dd></div>
      <div className="min-w-0 sm:col-span-2"><dt className="text-muted">{t('Source references')}</dt><dd className="mt-1 break-all text-forest">{selected.source_ids.length ? selected.source_ids.map((id, index) => <span key={index}>{index > 0 && ' · '}<bdi>{id}</bdi></span>) : t('Not provided')}</dd></div>
    </dl>}
    <label className="mt-4 flex min-h-11 items-center gap-2 text-sm text-forest"><input type="checkbox" disabled={!selected} checked={Boolean(selected && selection.includeHistorical)} onChange={event => selection.setIncludeHistorical(event.target.checked)}/>{t('Include historical evidence')}</label>
    <p className="text-xs leading-6 text-muted">{t('Including historical evidence does not make it a current observation.')}</p>
    {selected && <RequestFeedback state={selection.workspaceState} className="mt-3 text-sm text-muted"/>}
    <label className="mt-4 grid gap-1.5 text-sm font-semibold text-forest">{t('Study area')}<select aria-label={t('Study area')} aria-describedby="study-area-explanation" disabled={!selection.areas.length} value={selection.aoiId} onChange={event=>selection.chooseArea(event.target.value)} className={selectClass}><option value="">{t('Choose a study area')}</option>{selection.areas.map(area=><option key={area.aoi_id} value={area.aoi_id}>{t(area.label)}</option>)}</select></label>
    <p id="study-area-explanation" className="mt-2 text-xs leading-6 text-muted">{t('The reference extent is derived from OSM campus geometry. It does not establish field access or historical observation locations.')}</p>
    {selected?.state==='simulation' && <p role="note" className="mt-3 rounded-lg bg-[#fbf4e2] p-3 text-sm">{t('Simulation only. Generated conditions are separate from real observations.')}</p>}
    <p role="status" className="mt-4 rounded-lg border border-[#dfd4b8] bg-[#fbf4e2] px-3 py-2 text-sm leading-6 text-[#695329]">{t(selection.analysisReady ? 'Selected scope is ready for service requests.' : readiness)}</p>
  </section>;
}
