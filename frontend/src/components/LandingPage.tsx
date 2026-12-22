import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Brand, LanguageToggle, useLocale } from '../i18n';

const steps = [
  { number: '01', label: 'Observe', title: 'Every street leaves a trace.', body: 'A crack, a worn surface, a difficult crossing. Begin with an observation and its source.', tag: 'Field observation', color: 'var(--color-priority)', x: 31, y: 61 },
  { number: '02', label: 'Understand', title: 'Put the observation in context.', body: 'Read the road, the evidence and the date together. Historical records keep their own place in time.', tag: 'Spatial context', color: 'var(--color-distance)', x: 55, y: 43 },
  { number: '03', label: 'Prioritize', title: 'Make the next step clearer.', body: 'Compare what needs attention, inspect the evidence and prepare a maintenance decision for review.', tag: 'Maintenance review', color: '#BBB2FF', x: 76, y: 28 },
];

function Arrow() { return <svg aria-hidden="true" className="direction-arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>; }

export function LandingPage({ onEnter, onAsk }: { onEnter: () => void; onAsk: () => void }) {
  const { t, language } = useLocale();
  const [step, setStep] = useState(0);
  const [roads, setRoads] = useState(true);
  const [sidewalks, setSidewalks] = useState(true);
  const [evidence, setEvidence] = useState(true);
  const [reveal, setReveal] = useState(64);
  const active = steps[step];
  return <div className="landing-shell">
    <header className="landing-header">
      <a href="#" className="text-mist" aria-label={t('Mirqab home')}><Brand/></a>
      <a className="landing-nav-link" href="#explore">{t('Explore the idea')} <span aria-hidden="true">↙</span></a>
      <div className="flex items-center gap-2 sm:gap-5"><LanguageToggle/><button className="landing-header-cta" onClick={onEnter}>{t('Open workspace')} <Arrow/></button></div>
    </header>
    <main>
      <section className="landing-hero">
        <div className="hero-copy">
          <p className="landing-eyebrow"><span/> {t('A closer look. A clearer decision.')}</p>
          <h1>{t('Read the street.')}<br/><span>{t('See the next step.')}</span></h1>
          <p className="hero-description">{t('A spatial workspace for road and sidewalk maintenance along the An-Najah old and new campus corridor.')}</p>
          <div className="hero-actions"><button className="landing-primary" onClick={onEnter}>{t('Enter the workspace')} <Arrow/></button><button className="landing-text-button" onClick={onAsk}><span aria-hidden="true">✦</span> {t('Ask Mirqab')}</button></div>
          <div className="hero-study"><span className="study-coordinate" aria-hidden="true">⌖</span><div><p>{t('Study area')}</p><b>{t('Nablus · An-Najah campus corridor')}</b></div><span className="study-line"/><span className="study-note">{t('Roads + sidewalks')}</span></div>
        </div>
        <div className="hero-scene" id="explore" aria-label={t('Interactive concept scene')}>
          <div className="scene-topline"><span className="scene-live"><i/> {t('Explore the layers')}</span><span className="scene-number" aria-hidden="true">{active.number} / 03</span></div>
          <div className="scene-map" style={{ '--reveal': `${reveal}%` } as CSSProperties}>
            <svg aria-hidden="true" className="scene-svg" viewBox="0 0 700 570" fill="none">
              <defs><pattern id="scene-grid" width="42" height="42" patternUnits="userSpaceOnUse"><path d="M42 0H0V42" stroke="#A49CEA" strokeOpacity=".12"/></pattern><linearGradient id="scene-road" x1="90" y1="440" x2="600" y2="150" gradientUnits="userSpaceOnUse"><stop stopColor="#7061DE"/><stop offset="1" stopColor="#D6D3FF"/></linearGradient></defs>
              <rect width="700" height="570" fill="url(#scene-grid)"/>
              <g stroke="#9690DF" strokeWidth="1" opacity=".23">{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${-80+i*9} 0C${90+i*14} ${75+i*8} ${-60+i*12} 200 ${100+i*14} 270S${450+i*5} 230 ${460+i*15} 570`}/>)}</g>
              <g fill="#9082DD" fillOpacity=".20" stroke="#AAA1EA" strokeOpacity=".14">{Array.from({ length: 45 }, (_, i) => { const x=80+(i%9)*62,y=100+Math.floor(i/9)*80;return <rect key={i} x={x} y={y} width={25+i%3*8} height={25+i%4*5} rx="3" transform={`rotate(-23 ${x} ${y})`}/>; })}</g>
              <g className={roads ? 'scene-layer' : 'scene-layer is-hidden'}><path d="M-30 482C139 465 104 338 289 307S424 209 730 146" stroke="var(--color-night)" strokeWidth="40"/><path d="M-30 482C139 465 104 338 289 307S424 209 730 146" stroke="url(#scene-road)" strokeWidth="27"/><path d="M-30 482C139 465 104 338 289 307S424 209 730 146" stroke="#252346" strokeWidth="1" strokeDasharray="7 10"/><path d="M179 0C200 146 242 192 289 307S382 428 395 600" stroke="var(--color-night)" strokeWidth="27"/><path d="M179 0C200 146 242 192 289 307S382 428 395 600" stroke="#5B5886" strokeWidth="16"/></g>
              <g className={sidewalks ? 'scene-layer' : 'scene-layer is-hidden'} stroke="var(--color-priority)" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round"><path d="M-30 506C152 489 125 359 293 329S442 232 730 170"/><path d="M155 0C176 145 223 206 267 312S360 433 371 600"/></g>
              <g className={evidence ? 'scene-layer' : 'scene-layer is-hidden'}><circle cx="217" cy="350" r="28" stroke="var(--color-priority)" strokeDasharray="3 5"/><circle cx="217" cy="350" r="8" fill="var(--color-priority)"/><circle cx="386" cy="246" r="22" stroke="var(--color-distance)"/><circle cx="386" cy="246" r="6" fill="var(--color-distance)"/><circle cx="532" cy="160" r="22" stroke="#BBB2FF"/><circle cx="532" cy="160" r="6" fill="#BBB2FF"/></g>
            </svg>
            <div className="scene-scan" aria-hidden="true"/>
            {steps.map((item, index) => <button key={item.number} className={`scene-point ${step === index ? 'is-active' : ''}`} style={{left:`${item.x}%`,top:`${item.y}%`,'--point-color':item.color} as CSSProperties} aria-label={t(item.label)} aria-pressed={step === index} onClick={()=>setStep(index)}><span>{item.number}</span></button>)}
            <div className="scene-insight" aria-live="polite"><span style={{color:active.color}}>↳ {t(active.tag)}</span><b>{t(active.title)}</b></div>
            <span className="scene-north" aria-hidden="true">↑</span>
          </div>
          <div className="scene-bottom"><label htmlFor="reveal">{t('Move through the view')}<input id="reveal" type="range" min="15" max="90" value={reveal} onChange={event=>setReveal(Number(event.target.value))}/></label><span>{t('Concept scene · no geographic coordinates')}</span></div>
        </div>
      </section>
      <section className="landing-process" aria-label={t('Explore the process')}>
        <div className="process-intro"><p className="landing-eyebrow">{t('From observation to perspective')}</p><h2>{t('One place to connect the pieces.')}</h2><p>{t('Try the layers. Follow the story. Then explore the workspace.')}</p><div className="layer-controls" aria-label={t('Concept layers')}>{[['Roads',roads,setRoads],['Sidewalks',sidewalks,setSidewalks],['Evidence',evidence,setEvidence]].map(([label,enabled,set])=><button key={String(label)} type="button" aria-pressed={Boolean(enabled)} onClick={()=> (set as (value:boolean)=>void)(!enabled)}><span aria-hidden="true">{enabled?'−':'+'}</span>{t(String(label))}</button>)}</div></div>
        <div className="process-story"><div className="process-tabs" role="tablist" aria-label={t('Process stages')} onKeyDown={event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?2:(step+(event.key==='ArrowRight'?(language==='ar'?-1:1):(language==='ar'?1:-1))+3)%3;setStep(next);document.getElementById(`process-tab-${next}`)?.focus();}}}>{steps.map((item,index)=><button id={`process-tab-${index}`} key={item.number} role="tab" aria-controls="process-panel" aria-selected={step===index} tabIndex={step===index?0:-1} onClick={()=>setStep(index)}><span>{item.number}</span>{t(item.label)}</button>)}</div><div id="process-panel" role="tabpanel" aria-labelledby={`process-tab-${step}`} className="process-panel"><h3>{t(active.title)}</h3><p>{t(active.body)}</p><button onClick={onEnter}>{t('Explore in the workspace')} <Arrow/></button></div></div>
      </section>
      <section className="landing-transparency"><span aria-hidden="true">◎</span><div><b>{t('A clear view starts with honest data.')}</b><p>{t('This is an interactive design preview. Sample issues and the concept scene are illustrative. Historical research is kept separate from verified current observations.')}</p></div><button onClick={onAsk}>{t('Ask about the data')} <Arrow/></button></section>
    </main>
    <footer className="landing-footer"><Brand/><p>{t('Roads. Sidewalks. A shared perspective.')}</p><span>{t('An-Najah National University · GIS project')}</span></footer>
  </div>;
}
