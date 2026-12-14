import { useLocale } from '../../i18n';
import type { Draft } from './model';
import type { DatasetRecord } from '../datasets/model';

export function JourneyPreview({ draft: d, dataset, review, onEdit, locked }: {
  draft: Draft; dataset?: DatasetRecord; review: boolean; onEdit: (step: number) => void; locked: boolean;
}) {
  const { t } = useLocale();
  const unknown = t('Not supplied');
  const date = d.precision === 'day' ? d.day : d.precision === 'month' ? d.month : d.precision === 'interval' ? `${d.periodStart || unknown} — ${d.periodEnd || unknown}` : '';
  const row = (label: string, value?: string) => <div className="journey-summary-row" key={label}><dt>{t(label)}</dt><dd dir="auto">{value?.trim() ? value : unknown}</dd></div>;
  return <aside aria-label={t('Your observation card')} className={`journey-preview ${review ? 'is-review' : ''}`}>
    <div className="journey-preview-top"><span className="journey-kicker">{t('Taking shape as you go')}</span><span className="journey-draft-label">{t('Draft only')}</span></div>
    <div className="journey-ticket-icon" aria-hidden="true">{d.kind === 'sidewalk' ? <svg viewBox="0 0 64 64"><path d="M10 17h44v34H10zM10 28h44M10 40h44M24 17v11m16 0v12M25 40v11"/></svg> : <svg viewBox="0 0 64 64"><path d="m21 10-9 44m31-44 9 44M32 13v7m0 8v8m0 8v7"/></svg>}</div>
    <h3>{d.kind ? t(d.kind === 'road' ? 'Road observation' : 'Sidewalk observation') : t('A clearer picture starts here')}</h3>
    <p className="journey-ticket-caption">{d.roadName.trim() ? <span dir="auto">{d.roadName}</span> : t('Add what you know. Leave the rest unknown.')}</p>
    <section><div className="journey-summary-heading"><h4>{t('The observation')}</h4><button type="button" disabled={locked} onClick={() => onEdit(0)}>{t('Edit observation')}</button></div>
      <dl>{row('Observation type', d.category)}{row('Observed severity', d.severity ? t({ low: 'Low', medium: 'Medium', high: 'High' }[d.severity]) : '')}</dl></section>
    <section><div className="journey-summary-heading"><h4>{t('Its evidence')}</h4><button type="button" disabled={locked} onClick={() => onEdit(1)}>{t('Edit evidence')}</button></div>
      {review || d.origin || d.sourceLocator || d.sourceId ? <dl>{row('Evidence origin', d.origin ? t(d.origin === 'field' ? 'Field visit' : 'Historical document') : '')}
        {row('Dataset version', dataset ? `${dataset.dataset_id} · ${dataset.version}` : '')}{row('Source identifier', d.sourceId)}{row('Source location', d.sourceLocator)}
        {row('Observation time', date)}{row('Date precision', t({ day: 'Exact day', month: 'Month only', interval: 'Date interval', unknown: 'Unknown' }[d.precision]))}
        {row('Source station / chainage', d.station)}{row('Source direction', d.direction)}
        {row('Coordinates', d.latitude.trim() && d.longitude.trim() ? `${d.latitude}, ${d.longitude}` : d.sourceX.trim() || d.sourceY.trim() ? t('Native coordinates only; location unconfirmed') : '')}
      </dl> : <p className="journey-help">{t('Your source and time will appear at the next stop.')}</p>}</section>
    <p className="journey-preview-foot">{t('This card is a draft, not a verified condition report.')}</p>
  </aside>;
}
