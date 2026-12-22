import { useLocale } from '../../i18n';
import { chatRecords, evidenceLabels, safeSourceUrl } from './model';
import type { ChatResult, Citation } from './model';

const sourceText = 'whitespace-pre-wrap break-words [overflow-wrap:anywhere]';
const metadata = 'mt-1 grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-x-3 gap-y-1 text-[11px] leading-5';

function SourceCitation({ citation }: { citation: Citation }) {
  const { t } = useLocale();
  const href = safeSourceUrl(citation.source_url);
  const unknown = t('Not supplied');
  const title = citation.source_title.trim() ? citation.source_title : t('Untitled source');
  return <li className="min-w-0 border-t border-line py-2 first:border-t-0">
    <p dir="auto" className={`${sourceText} text-xs font-semibold`}>
      {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="underline decoration-[#8ca594] underline-offset-2">{title}</a> : title}
    </p>
    <p className="mt-1 text-[11px] leading-5 text-[#695329]">{t(evidenceLabels[citation.evidence_class])}</p>
    <dl className={metadata}>
      <dt className="text-muted">{t('Source identifier')}</dt><dd dir="auto" className={sourceText}>{citation.source_id.trim() ? citation.source_id : unknown}</dd>
      <dt className="text-muted">{t('Source location')}</dt><dd dir="auto" className={sourceText}>{citation.locator.trim() ? citation.locator : unknown}</dd>
      <dt className="text-muted">{t('Observation period as reported')}</dt><dd dir="auto" className={sourceText}>{citation.observation_period_raw?.trim() ? citation.observation_period_raw : unknown}</dd>
      <dt className="text-muted">{t('Publication year')}</dt><dd><bdi>{citation.publication_year ?? unknown}</bdi></dd>
    </dl>
    {citation.source_url !== null && !href && <p className="mt-1 text-[11px] text-muted">{t('Source link unavailable; the reference is shown as text.')}</p>}
  </li>;
}

export function ChatEvidence({ result }: { result: ChatResult }) {
  const { t } = useLocale();
  const { provenance: p } = result;
  const records = chatRecords(result);
  const historical = result.citations.some(citation => citation.evidence_class.startsWith('historical_'));
  const unknown = t('Not supplied');
  const versions = [
    ['Dataset version', p.dataset_version], ['Method version', p.method_version],
    ['Evidence corpus version', p.corpus_version], ['Embedding version', p.embedding_version],
    ['Routing network version', p.network_version], ['Study area version', p.aoi_version],
  ] as const;
  return <div className="min-w-0">
    {!!result.data.grounded_facts?.length&&<details className="mt-3 border-t border-line pt-1"><summary className="min-h-11 cursor-pointer py-2 text-xs font-semibold">{t('Grounded result details')}</summary><p className="mb-2 text-xs text-muted">{t('These facts and calculations come from the service, independently of the explanation wording.')}</p><div className="grid gap-3">{result.data.grounded_facts.map(fact=><p key={fact.id} dir="auto" className="whitespace-pre-wrap break-words text-xs leading-6">{fact.text}</p>)}</div></details>}
    <details className="mt-3 border-t border-line pt-2"><summary className="min-h-11 cursor-pointer py-2 text-xs font-semibold">{t('View supporting sources')} ({result.citations.length})</summary><section aria-label={t('Sources')}>
      <h3 className="text-xs font-bold">{t('Sources')}</h3>
      {result.citations.length ? <ol aria-label={t('Cited evidence')} className="mt-1 min-w-0">{result.citations.map((citation, index) => <SourceCitation key={index} citation={citation}/>)}</ol>
        : <p className="mt-1 text-xs leading-6 text-muted">{t('No source references were returned. This answer cannot be checked against cited evidence.')}</p>}
      {historical && <p className="mt-2 rounded-lg bg-[#fbf4e2] px-2 py-1.5 text-[11px] leading-5 text-[#695329]">{t('Historical evidence does not establish current conditions. Publication year is separate from observation time.')}</p>}
    </section></details>
    {result.warnings.length > 0 && <section aria-label={t('Source warnings')} className="mt-3 border-t border-line pt-2">
      <h3 className="text-xs font-bold">{t('Source warnings')}</h3><ul className="mt-1 space-y-1">{[...new Set(result.warnings)].map((warning, index) => <li key={index} dir="auto" className={`${sourceText} text-xs leading-6 text-muted`}>{warning}</li>)}</ul>
    </section>}
    {(records.unlocatedIds.length > 0 || records.features.length > 0) && <details className="mt-3 border-t border-line pt-1">
      <summary className="min-h-11 cursor-pointer py-2 text-xs font-semibold">{t('Records in this response')}</summary>
      {records.unlocatedIds.length > 0 && <div><h4 className="text-[11px] font-semibold">{t('Records without a location')} ({records.unlocatedIds.length})</h4>
        <p className="mt-1 text-[11px] leading-5 text-muted">{t('These records are not placed on a map. Missing locations do not mean there are no maintenance issues.')}</p>
        <ul aria-label={t('Records without a location')} className="mt-1 space-y-1">{records.unlocatedIds.map(id => <li key={id} dir="auto" className={`${sourceText} text-[11px]`}>{id}</li>)}</ul></div>}
      {records.features.length > 0 && <div className="mt-2"><h4 className="text-[11px] font-semibold">{t('Returned features')} ({records.features.length})</h4>
        <ul aria-label={t('Returned features')} className="mt-1 space-y-2">{records.features.map((feature, index) => <li key={index} className="text-[11px] leading-5"><bdi className={sourceText}>{feature.id}</bdi><span className="block text-muted">{t(feature.locationLabel)}</span></li>)}</ul>
      </div>}
    </details>}
    <details className="mt-3 border-t border-line pt-1">
      <summary className="min-h-11 cursor-pointer py-2 text-xs font-semibold">{t('Result provenance')}</summary>
      <p className="text-[11px] leading-5 text-muted">{t('These details are reported by the service. They do not independently verify the source or current road conditions.')}</p>
      <dl className={`${metadata} mt-2`}>
        <dt className="text-muted">{t('Request reference')}</dt><dd className={sourceText}><bdi>{result.request_id}</bdi></dd>
        {versions.map(([label, value]) => <div key={label} className="contents"><dt className="text-muted">{t(label)}</dt><dd dir="auto" className={sourceText}>{value?.trim() ? value : unknown}</dd></div>)}
        <dt className="text-muted">{t('Result computed at')}</dt><dd className={sourceText}><time dateTime={p.computed_at} dir="ltr">{p.computed_at}</time></dd>
        <dt className="text-muted">{t('Answer reuse')}</dt><dd>{t(p.cache_hit ? 'Returned from cache' : 'Not returned from cache')}</dd>
      </dl>
      <p className="mt-2 text-[11px] leading-5 text-muted">{t('Computation time is not observation time. Cache status does not establish data freshness.')}</p>
      {!result.warnings.length && <p className="mt-2 text-[11px] leading-5 text-muted">{t('No source warnings were returned; this does not establish completeness.')}</p>}
      {result.data.tool_trace.length > 0 && <div className="mt-3"><h4 className="text-[11px] font-semibold">{t('Processing trace reported by the service')}</h4><ul className="mt-1 space-y-2">{result.data.tool_trace.map((entry, index) => <li key={index} className="text-[11px] leading-5">
        <bdi className={sourceText}>{entry.tool}</bdi><span className="block text-muted">{t({ completed: 'Completed', insufficient_evidence: 'Insufficient evidence', no_path: 'No permitted path' }[entry.status])} · <bdi>{entry.duration_ms}</bdi> {t('ms')}</span>
      </li>)}</ul></div>}
    </details>
  </div>;
}
