import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { apiClient, ApiError } from '../../api/client';
import type { ApiClient, OperationOutput } from '../../api/client';
import { RequestFeedback } from '../../components/RequestFeedback';
import { useApiRequest } from '../../hooks/useApiRequest';
import { useLocale } from '../../i18n';
import type { DatasetRecord } from '../datasets/model';
import { buildObservation, emptyDraft, firstStepFields, submissionBlocker, validateDraft } from './model';
import type { Draft, DraftErrors, Field } from './model';
import { JourneyPreview } from './JourneyPreview';
import './journey.css';

const steps = ['The observation', 'Place, time & evidence', 'Review & send'];
const severityLabels = { low: 'Low', medium: 'Medium', high: 'High' };
const categories = ['Pothole', 'Cracking', 'Surface wear', 'Obstruction', 'Uneven paving'];
type Props = { dataset?: DatasetRecord; selectionScope: string; active: boolean; onChooseData: () => void; client?: ApiClient };

function Scene({ kind }: { kind: Draft['kind'] }) {
  return <svg aria-hidden="true" viewBox="0 0 150 100" className="journey-scene">
    <path d="M-8 82C33 15 81 91 160 12" stroke="#5EE7F2" strokeWidth="31" fill="none"/>
    <path d="M-8 82C33 15 81 91 160 12" stroke="#FFBC63" strokeWidth="1.5" strokeDasharray="6 7" fill="none"/>
    <circle cx={kind === 'sidewalk' ? 101 : 47} cy={kind === 'sidewalk' ? 52 : 49} r="12" fill="#F6F5FA"/>
    <circle cx={kind === 'sidewalk' ? 101 : 47} cy={kind === 'sidewalk' ? 52 : 49} r="4" fill="var(--color-priority)"/>
  </svg>;
}

export function ObservationJourney({ dataset, selectionScope, active, onChooseData, client = apiClient }: Props) {
  const { t } = useLocale();
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [receiptUncertain, setReceiptUncertain] = useState(false);
  const [observationId, setObservationId] = useState(() => crypto.randomUUID());
  const scope = JSON.stringify([selectionScope, dataset, observationId]);
  const { state, run, reset, cancel } = useApiRequest<OperationOutput<'create_observation'>>(scope);
  const lock = useRef<number | null>(null); const serial = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const busy = state.status === 'loading';
  const accepted = state.status === 'success' ? state.data : undefined;
  const locked = busy || !!accepted;
  const blocker = submissionBlocker(draft, dataset);
  useLayoutEffect(() => { lock.current = null; serial.current++; }, [scope]);
  useEffect(() => { if (!active && state.status === 'loading') { cancel(); lock.current = null; } }, [active, state.status, cancel]);
  useEffect(() => {
    if (active) heading.current?.focus({ preventScroll: true });
  }, [step, active]);
  useEffect(() => { setDraft(value => ({ ...value, sourceId: '' })); }, [dataset?.dataset_id, dataset?.version]);

  function update<K extends Field>(key: K, value: Draft[K]) {
    if (locked) return;
    reset(); setDraft(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: undefined }));
  }
  function move(next: number) {
    if (locked) return;
    setStep(next); setErrors({});
  }
  function showErrors(nextErrors: DraftErrors) {
    setErrors(nextErrors);
    const first = Object.keys(nextErrors)[0] as Field | undefined;
    if (first) {
      setStep(firstStepFields.includes(first) ? 0 : 1);
      requestAnimationFrame(() => document.getElementById(`observation-${first}`)?.focus());
    }
  }
  function next() {
    const all = validateDraft(draft);
    const relevant = Object.fromEntries(Object.entries(all).filter(([key]) => step === 0 ? firstStepFields.includes(key as Field) : !firstStepFields.includes(key as Field))) as DraftErrors;
    if (Object.keys(relevant).length) { showErrors(relevant); return; }
    setErrors({}); setStep(value => Math.min(2, value + 1));
  }
  async function send() {
    if (!active || locked || lock.current !== null || !dataset || blocker) return;
    const problems = validateDraft(draft);
    if (Object.keys(problems).length) { showErrors(problems); return; }
    const token = ++serial.current; lock.current = token;
    setReceiptUncertain(true);
    try {
      const outcome = await run(async signal => {
        const payload = buildObservation(draft, dataset, observationId);
        const result = await client.request('create_observation', payload, { signal });
        if (result.observation_id !== observationId) throw new ApiError('INVALID_RESPONSE', { requestId: result.request_id });
        return result;
      });
      if (outcome?.status === 'success' || (outcome && 'error' in outcome && ['NOT_IMPLEMENTED', 'INVALID_ARGUMENT', 'INVALID_REQUEST', 'DATA_NOT_READY'].includes(outcome.error.code))) setReceiptUncertain(false);
    } finally { if (lock.current === token) lock.current = null; }
  }

  const field = (key: Field, label: string, options: { type?: string; help?: string; inputMode?: 'decimal' | 'numeric'; placeholder?: string } = {}) => <div className="journey-field" key={key}>
    <label htmlFor={`observation-${key}`}>{t(label)}</label>
    <input id={`observation-${key}`} type={options.type || 'text'} inputMode={options.inputMode} value={draft[key]}
      placeholder={options.placeholder ? t(options.placeholder) : undefined}
      dir={['date', 'month'].includes(options.type || '') || options.inputMode ? 'ltr' : 'auto'}
      aria-invalid={!!errors[key]} aria-describedby={[options.help ? `observation-${key}-help` : '', errors[key] ? `observation-${key}-error` : ''].filter(Boolean).join(' ') || undefined}
      onChange={event => update(key, event.target.value as never)}/>
    {options.help && <p id={`observation-${key}-help`} className="journey-help">{t(options.help)}</p>}
    {errors[key] && <p id={`observation-${key}-error`} className="journey-field-error">{t(errors[key]!)}</p>}
  </div>;
  const choice = (key: 'kind' | 'origin', value: string, label: string, caption: string, icon: ReactNode) => <label className="journey-choice" key={value}>
    <input id={value === 'road' || value === 'field' ? `observation-${key}` : undefined} type="radio" name={`observation-${key}`} value={value} checked={draft[key] === value}
      aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `observation-${key}-error` : undefined} onChange={() => update(key, value as never)}/>
    <span className="journey-choice-icon" aria-hidden="true">{icon}</span><span><strong>{t(label)}</strong><small>{t(caption)}</small></span><span className="journey-choice-check" aria-hidden="true">{draft[key] === value ? '✓' : '+'}</span>
  </label>;
  const roadIcon = <svg viewBox="0 0 32 32"><path d="m10 4-5 24M22 4l5 24M16 5v4m0 5v4m0 5v4"/></svg>;
  const sidewalkIcon = <svg viewBox="0 0 32 32"><path d="M4 6h24v22H4zM4 13h24M4 21h24M12 6v7m9 0v8m-9 0v7"/></svg>;
  const advancedError = ['station', 'direction', 'chainageStart', 'chainageEnd', 'sourceRow', 'reportYear', 'publicationYear', 'sourceX', 'sourceY'].some(key => errors[key as Field]);

  return <div className="observation-journey">
    <header className="journey-hero"><div><p className="journey-kicker">{t('Observation journey')}</p><h2>{t('Small details. Better streets.')}</h2><p>{t('Three short stops to turn what you noticed into a clear record.')}</p></div><Scene kind={draft.kind}/></header>
    <nav aria-label={t('Observation steps')} className="journey-steps"><ol>{steps.map((label, i) => <li key={label} className={i < step ? 'is-complete' : i === step ? 'is-current' : ''}>
      <button type="button" disabled={i > step || locked} aria-current={i === step ? 'step' : undefined} onClick={() => move(i)}><span className="journey-step-number" aria-hidden="true">{i < step ? '✓' : `0${i + 1}`}</span><span>{t(label)}</span></button>
    </li>)}</ol></nav>
    <form noValidate onSubmit={event => { event.preventDefault(); if (step === 2) void send(); else next(); }}>
      <div className="journey-grid">
        <section className="journey-page" aria-label={t(steps[step])}>
          <p className="journey-kicker">{t('Stop')} {step + 1} / 3</p>
          <h3 tabIndex={-1} ref={heading}>{t(['What caught your attention?', 'Give your observation its context.', 'One last look before it goes.'][step])}</h3>
          <p className="journey-intro">{t(['Start with the place and what you noticed. Unknown details can stay unknown.', 'Keep the source wording and the observation date. A report date is not an observation date.', 'Check your card. Sending a record does not make its condition or location verified.'][step])}</p>
          {Object.values(errors).some(Boolean) && <p role="alert" className="journey-validation">{t('Check the highlighted fields before continuing.')}</p>}
          <fieldset disabled={locked} className="journey-fields">
            {step === 0 && <>
              <fieldset><legend>{t('Where did you notice it?')}</legend><div className="journey-choice-grid">
                {choice('kind', 'road', 'Road', 'Surface, edges and road condition', roadIcon)}
                {choice('kind', 'sidewalk', 'Sidewalk', 'Paving, access and walking space', sidewalkIcon)}
              </div>{errors.kind && <p id="observation-kind-error" className="journey-field-error">{t(errors.kind)}</p>}</fieldset>
              <div className="journey-field"><label htmlFor="observation-category">{t('What did you notice?')}</label>
                <p className="journey-help">{t('Use the original description, or pick a starting point below.')}</p>
                <div className="journey-chips" role="group" aria-label={t('Observation suggestions')}>{categories.map(category => <button type="button" key={category} aria-pressed={draft.category === t(category)} onClick={() => update('category', draft.category === t(category) ? '' : t(category))}>{t(category)}</button>)}</div>
                <input id="observation-category" value={draft.category} dir="auto" onChange={e => update('category', e.target.value)} placeholder={t('Describe it in the source’s own words')}/>
              </div>
              {field('roadName', 'Road or place name', { help: 'Keep the name as written in the source. Leave it blank if unknown.' })}
              <fieldset><legend>{t('Observed severity')}</legend><div className="journey-severity" role="group" aria-label={t('Observed severity')}>
                {(['', 'low', 'medium', 'high'] as const).map(level => <button type="button" key={level} aria-pressed={draft.severity === level} className={`severity-${level || 'unknown'}`} onClick={() => update('severity', level)}>{t(level ? severityLabels[level] : 'Unknown')}</button>)}
              </div><p className="journey-help">{t('This describes the evidence; it is not a calculated maintenance priority.')}</p></fieldset>
            </>}
            {step === 1 && <>
              <fieldset><legend>{t('Where does the evidence come from?')}</legend><div className="journey-choice-grid">
                {dataset?.state === 'simulation' ? choice('origin','simulation','Simulation','Generated example; no actual visit',<span>◇</span>) : <>
                  {choice('origin', 'field', 'Field visit', 'A note from an actual visit', <span>↗</span>)}
                  {choice('origin', 'historical_document', 'Historical document', 'A dated report, thesis or record', <span>≡</span>)}
                </>}
              </div>{errors.origin && <p id="observation-origin-error" className="journey-field-error">{t(errors.origin)}</p>}</fieldset>
              {draft.origin === 'field' && <p role="note" className="journey-note">{t('An actual visit stays unreviewed until checked. Do not submit a simulated visit as field evidence.')}</p>}
              {dataset?.state === 'simulation' && <p role="note" className="journey-note">{t('Simulation only. This record does not describe a field visit or current road conditions.')}</p>}
              <div className="journey-source-box"><div><strong>{t('Attach it to its evidence')}</strong><p>{dataset ? <bdi>{dataset.dataset_id} · {dataset.version}</bdi> : t('No data version selected')}</p></div><button type="button" onClick={onChooseData}>{t('Choose data version')}</button></div>
              <div className="journey-two-col"><div className="journey-field"><label htmlFor="observation-sourceId">{t('Source identifier')}</label>
                <select id="observation-sourceId" value={draft.sourceId} disabled={!dataset?.source_ids.length} onChange={e => update('sourceId', e.target.value)}><option value="">{t('Choose a registered source')}</option>{dataset?.source_ids.map(id => <option key={id} value={id}>{id}</option>)}</select>
                <p className="journey-help">{t('Sources are supplied by the selected dataset. No source is invented here.')}</p>
              </div>{field('sourceLocator', 'Source location', { help: 'A page, table, row, or field-note reference. Keep it traceable.' })}</div>
              <fieldset><legend>{t('When was it observed?')}</legend><div className="journey-field"><label htmlFor="observation-precision">{t('Date precision')}</label>
                <select id="observation-precision" value={draft.precision} onChange={e => update('precision', e.target.value as Draft['precision'])}>{(['unknown', 'day', 'month', 'interval'] as const).map(value => <option key={value} value={value}>{t({ unknown: 'Unknown', day: 'Exact day', month: 'Month only', interval: 'Date interval' }[value])}</option>)}</select></div>
                {draft.precision === 'day' && field('day', 'Observation date', { type: 'date' })}
                {draft.precision === 'month' && field('month', 'Observed month', { type: 'month', help: 'A month stays a month. No exact day will be invented.' })}
                {draft.precision === 'interval' && <div className="journey-two-col">{field('periodStart', 'Period start', { type: 'date' })}{field('periodEnd', 'Period end', { type: 'date' })}</div>}
              </fieldset>
              <fieldset><legend>{t('Location, if known')}</legend><p className="journey-help">{t('Use recorded latitude and longitude only. No campus center or location is filled in for you.')}</p>
                <div className="journey-two-col">{field('latitude', 'Latitude', { inputMode: 'decimal' })}{field('longitude', 'Longitude', { inputMode: 'decimal' })}</div>
                <div className="journey-two-col">{field('gpsAccuracy', 'GPS accuracy (m)', { inputMode: 'decimal' })}{field('photoReference', 'Photo reference', { help: 'A text reference only. Photo upload is not available.' })}</div>
              </fieldset>
              <details className="journey-details" open={advancedError || undefined}><summary>{t('Source details & chainage')}<span>{t('Optional')}</span></summary><div className="journey-fields">
                <p className="journey-help">{t('Preserve native coordinates, direction and station text exactly. No coordinate conversion is performed.')}</p>
                <div className="journey-two-col">{field('station', 'Source station / chainage')}{field('direction', 'Source direction')}</div>
                <div className="journey-two-col">{field('chainageStart', 'Chainage start (m)', { inputMode: 'decimal' })}{field('chainageEnd', 'Chainage end (m)', { inputMode: 'decimal' })}</div>
                {field('directionReference', 'Direction reference')}
                <div className="journey-two-col">{field('sourceX', 'Native source X', { inputMode: 'decimal' })}{field('sourceY', 'Native source Y', { inputMode: 'decimal' })}</div>
                {field('sourceCrs', 'Source CRS as written')}{field('sourceDateRaw', 'Source date as written')}
                <div className="journey-two-col">{field('reportYear', 'Report year', { inputMode: 'numeric' })}{field('publicationYear', 'Publication year', { inputMode: 'numeric' })}</div>
                <div className="journey-two-col">{field('sourceRow', 'Source row order', { inputMode: 'numeric' })}{field('sourceRecord', 'Source record identifier')}</div>
                {field('assetId', 'Linked asset identifier', { help: 'Only enter an existing asset ID if it is known.' })}
              </div></details>
            </>}
            {step === 2 && <div className="journey-review">
              <div className="journey-review-mark" aria-hidden="true">↗</div>
              <h4>{t('A traceable note, ready for a closer look.')}</h4>
              <ul><li>{t('Your original wording stays with the record.')}</li><li>{t('Unknown details stay unknown, never zero or a guessed date.')}</li><li>{t('Historical evidence stays historical. Locations still need review.')}</li></ul>
              <p className="journey-note">{t('Review the card before sending. You can return to either stop to edit it.')}</p>
              {(['chainageStart', 'chainageEnd', 'directionReference', 'sourceX', 'sourceY', 'sourceCrs', 'sourceDateRaw', 'reportYear', 'publicationYear', 'sourceRow', 'sourceRecord', 'assetId', 'gpsAccuracy', 'photoReference'] as const).some(key => draft[key].trim()) && <details className="journey-details journey-review-extra"><summary>{t('Additional source details')}</summary><dl>
                {([['chainageStart', 'Chainage start (m)'], ['chainageEnd', 'Chainage end (m)'], ['directionReference', 'Direction reference'], ['sourceX', 'Native source X'], ['sourceY', 'Native source Y'], ['sourceCrs', 'Source CRS as written'], ['sourceDateRaw', 'Source date as written'], ['reportYear', 'Report year'], ['publicationYear', 'Publication year'], ['sourceRow', 'Source row order'], ['sourceRecord', 'Source record identifier'], ['assetId', 'Linked asset identifier'], ['gpsAccuracy', 'GPS accuracy (m)'], ['photoReference', 'Photo reference']] as const).filter(([key]) => draft[key].trim()).map(([key, label]) => <div key={key} className="journey-summary-row"><dt>{t(label)}</dt><dd dir="auto">{draft[key]}</dd></div>)}
              </dl></details>}
            </div>}
          </fieldset>
        </section>
        <JourneyPreview draft={draft} dataset={dataset} review={step === 2} onEdit={move} locked={locked}/>
      </div>
      {step === 2 && <div className="journey-send-state">
        {blocker && !accepted && <p role="status" className="journey-note">{t(blocker)}</p>}
        <RequestFeedback state={state} className="journey-request-message"/>
        {receiptUncertain && <p className="journey-help">{t('A stopped or failed request does not prove that nothing was stored. This draft keeps the same record ID; check receipt before creating another copy.')}</p>}
        {accepted && <div role="status" className="journey-received"><span aria-hidden="true">✓</span><div><h3>{t('Sent for review')}</h3><p>{t('The service accepted this record as pending review. It has not been marked verified.')}</p><p>{t('Record ID')}: <bdi>{accepted.observation_id}</bdi></p><p>{t('Request reference')}: <bdi>{accepted.request_id}</bdi></p></div></div>}
      </div>}
      <footer className="journey-footer"><p>{t('Kept in this workspace tab only. Refreshing or leaving the workspace clears the draft.')}</p><div>
        {step > 0 && !accepted && <button type="button" className="journey-back" disabled={busy} onClick={() => move(step - 1)}>{t('Previous stop')}</button>}
        {!accepted && <button type="submit" className="journey-primary" disabled={busy || (step === 2 && !!blocker)}>{t(step === 2 ? busy ? 'Sending for review…' : 'Send for review' : 'Continue')}<span aria-hidden="true">↗</span></button>}
        {busy && <button type="button" className="journey-back" onClick={() => { cancel(); lock.current = null; }}>{t('Cancel request')}</button>}
        {accepted && <button type="button" className="journey-primary" onClick={() => { reset(); setDraft(emptyDraft()); setReceiptUncertain(false); setObservationId(crypto.randomUUID()); setStep(0); setErrors({}); }}>{t('Add another observation')}<span aria-hidden="true">+</span></button>}
      </div></footer>
    </form>
  </div>;
}
