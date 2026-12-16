import {ReportReview} from './features/reviews/ReportReview';
import type { ChatContext } from './components/ChatAssistant';
import { PublicWorkspace } from './features/reporting/PublicWorkspace';
import { LiveWorkspace } from './features/workspace/LiveWorkspace';
import { ServiceMapPanel } from './features/map/ServiceMapPanel';
import { useDatasetSelection } from './features/datasets/useDatasetSelection';
import { DataSelectionPanel } from './features/datasets/DataSelectionPanel';
import { severity, categories, issues, dateLabel, actions, description, filterIssues } from './features/preview/model';
import type { Level, Category, Issue } from './features/preview/model';
import { useLocale, Brand, LanguageToggle } from './i18n';
import { LandingPage } from './components/LandingPage';
import { ChatAssistant } from './components/ChatAssistant';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
const paths: Record<string, ReactNode> = {
  chat: <><path d="M21 11a8 8 0 0 1-8 8H7l-4 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" /><path d="M7 8h10M7 12h7" /></>,
  dashboard: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15" /></>,
  issues: <><rect x="5" y="5" width="14" height="16" rx="2" /><rect x="9" y="3" width="6" height="4" rx="1" /><path d="M9 12h6m-6 4h6" /></>,
  analytics: <path d="M4 3v17h17M9 15v-4m5 4V6m5 9V9" />,
  plan: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2" /></>,
  reports: <><path d="M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h7" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="m10 3-1 3-3 1-2 3 2 2-1 3 2 3 3-1 2 3 3-1 1-3 3-1 1-3-2-2V7l-3-2-3 1z" /></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  chevron: <path d="m9 18 6-6-6-6" />,
  down: <path d="m6 9 6 6 6-6" />,
  search: <><circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 5 5" /></>,
  filter: <><path d="M4 7h16M4 17h16" /><circle cx="9" cy="7" r="2" fill="currentColor" /><circle cx="15" cy="17" r="2" fill="currentColor" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5" /></>,
  target: <><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" /><path d="M12 2v3m0 14v3M2 12h3m14 0h3" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  x: <path d="m6 6 12 12M18 6 6 18" />,
  location: <><path d="M19 10c0 5-7 10-7 10s-7-5-7-10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2" /></>,
  check: <path d="m5 12 4 4 10-10" />,
  bell: <><path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zM10 20h4" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  exit: <path d="M12 4H5v16h7m-1-8h10m-4-4 4 4-4 4" />,
  route: <><circle cx="5" cy="18" r="2" /><circle cx="19" cy="6" r="2" /><path d="M7 18h8a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h8" /></>,
  expand: <path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4" />,
  crack: <path d="m12 10 2-4 4-2m-6 6-4-2-2-5m6 7-3 4-4-1-3 3m7-2 1 4-2 4m4-12 4 3 4-1 2 2m-6-1v4l3 3" />,
  wear: <><path d="M4 3h4v4h4v4h4v4h4v6H4zM5 15l5-5m-5 9 8-7m-4 8 6-5m-1 5 4-3" /></>,
  pothole: <><path d="M2 15h4m12 0h4M12 8V3m4 6 2-4M8 10 5 7" /><ellipse cx="12" cy="15" rx="6" ry="3" /><path d="M7 16c3-2 7-2 10 0" strokeWidth="2.7" /></>
};
function Icon({
  name,
  size = 20
}: {
  name: string;
  size?: number;
}) {
  const {t:tx}=useLocale();
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{tx(paths[name])}</svg>;
}
function Logo() {
  return <Brand />;
}
function Pin({
  level,
  size = 34
}: {
  level: Level;
  size?: number;
}) {
  const {t:tx}=useLocale();
  return <svg aria-hidden="true" width={size} height={size * 1.16} viewBox="0 0 34 40" fill="none" className="shrink-0"><ellipse cx="17" cy="36" rx="8" ry="2.6" fill="#263b31" opacity=".19" /><path d="M17 36C12 30 3 21 3 15a14 14 0 0 1 28 0c0 6-9 15-14 21Z" fill={severity[level].color} stroke="#4a403a" strokeWidth="1.1" /><circle cx="17" cy="15" r="9.7" fill="#fff9ee" stroke="#53473e" strokeWidth="1" />{tx(level === 'High' ? <><path d="M16 9.5a1.15 1.15 0 0 1 2 0l5 9a1 1 0 0 1-.9 1.5H12a1 1 0 0 1-.9-1.5Z" fill="#352e32" /><path d="M17 12.5v3m0 1.7v.3" stroke="#fff9ee" strokeLinecap="round" /></> : level === 'Scheduled' ? <path d="m12.5 10 9 10m-1-10-8 10m6-8 3 1 1-3m-9 3-3-2m1 9 2 1m6-1 2 1" stroke="#3c3434" strokeWidth="1.45" strokeLinecap="round" /> : <path d="M11 20c2-5 7-6 9-4 1 1 1 2 1 4m-7-7c0-3 4-5 6-3 1 2-2 4-4 5" stroke="#3c3434" strokeWidth="1.5" strokeLinecap="round" />)}</svg>;
}
const card = 'rounded-2xl border border-line bg-white shadow-[0_2px_5px_#233b3106]';
const iconBtn = 'grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-white text-forest hover:bg-[#eef2ec]';
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-forest px-4 text-sm font-semibold text-white hover:bg-[#35574a]';
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-forest hover:bg-[#eef2ec]';
function Badge({
  level
}: {
  level: Level;
}) {
  const {
    t: tx
  } = useLocale();
  const s = severity[level];
  return <span style={{
    background: s.fill,
    color: s.ink
  }} className="inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-1 text-xs font-bold"><span className="size-1.5 rounded-full" style={{
      background: s.color
    }} />{tx(s.label)}</span>;
}
function Status({
  value
}: {
  value: string;
}) {
  const {
    t: tx
  } = useLocale();
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${value === 'Resolved' ? 'bg-[#e7f0e8] text-[#315a3d]' : value === 'Reviewed' ? 'bg-[#e8edf4] text-[#324c6a]' : value === 'In progress' ? 'bg-[#f8efda] text-[#705018]' : 'bg-[#f7eae4] text-[#803922]'}`}><span className="size-1.5 rounded-full bg-current" />{tx(value)}</span>;
}
const major = [{
  name: 'North Ring Road',
  d: 'M-40 119 Q107 128 206 58 Q306 -12 454 45 Q598 92 838 34'
}, {
  name: 'University Avenue',
  d: 'M-40 342 Q79 300 176 290 Q292 277 361 244 Q442 204 531 210 Q652 217 840 154'
}, {
  name: 'East Gate Road',
  d: 'M652 -35 Q604 79 612 161 Q617 222 662 275 Q719 345 714 526'
}, {
  name: 'West Loop',
  d: 'M103 -40 Q102 66 143 141 Q179 213 176 290 Q172 367 119 514'
}, {
  name: 'College Road',
  d: 'M353 -40 Q332 67 345 150 Q359 242 410 302 Q464 365 446 522'
}, {
  name: 'South Service Road',
  d: 'M-34 414 Q91 377 218 386 Q396 396 536 338 Q660 291 841 351'
}, {
  name: 'Research Park Drive',
  d: 'M524 -40 Q496 46 507 124 Q518 194 531 210 Q563 270 544 335 Q521 405 563 525'
}, {
  name: 'Library Walk',
  d: 'M232 133Q293 122 336 125L383 131'
}, {
  name: 'Sports Complex Road',
  d: 'M553 145Q589 132 624 117L737 103'
}, {
  name: 'Garden Walk',
  d: 'M177 272L218 259Q242 253 264 231L288 208'
}, {
  name: 'Visitor Center Road',
  d: 'M414 94L451 110Q484 122 508 124'
}, {
  name: 'West Parking Road',
  d: 'M36 221L81 212 112 206 176 191'
}];
const sectors = [{
  x: 38,
  y: 38,
  r: -21,
  c: 7,
  n: 6,
  w: 28,
  h: 22
}, {
  x: 210,
  y: 80,
  r: -19,
  c: 6,
  n: 6,
  w: 26,
  h: 24
}, {
  x: 375,
  y: 50,
  r: 13,
  c: 6,
  n: 7,
  w: 25,
  h: 25
}, {
  x: 556,
  y: 49,
  r: -10,
  c: 8,
  n: 7,
  w: 30,
  h: 22
}, {
  x: -22,
  y: 201,
  r: -13,
  c: 7,
  n: 8,
  w: 26,
  h: 22
}, {
  x: 174,
  y: 214,
  r: -12,
  c: 8,
  n: 7,
  w: 26,
  h: 22
}, {
  x: 405,
  y: 244,
  r: -17,
  c: 6,
  n: 7,
  w: 26,
  h: 25
}, {
  x: 570,
  y: 254,
  r: 14,
  c: 9,
  n: 8,
  w: 25,
  h: 21
}, {
  x: -16,
  y: 404,
  r: -12,
  c: 9,
  n: 7,
  w: 29,
  h: 22
}, {
  x: 216,
  y: 371,
  r: 8,
  c: 9,
  n: 7,
  w: 28,
  h: 23
}, {
  x: 479,
  y: 379,
  r: -15,
  c: 8,
  n: 7,
  w: 26,
  h: 20
}];
function MapArt({
  road = '',
  onRoad,
  condition = true
}: {
  road?: string;
  onRoad?: (name: string) => void;
  condition?: boolean;
}) {
  const {
    t: tx
  } = useLocale();
  return <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox="0 0 800 480" preserveAspectRatio="none">
    <rect width="800" height="480" fill="#f0ede3" />
    <path d="M0 0H253L195 46 100 100 0 94ZM800 0H626l-39 57 53 35 99-10 61 16ZM0 480V382l89-21 30 37-43 82ZM800 480H603l21-82 90-29 86 29Z" fill="#e0e7d6" />
    {tx(Array.from({
      length: 8
    }, (_, i) => <path key={i} d={`M${-40 + i * 12} 3Q${72 + i * 9} ${-37 + i * 8} ${93 + i * 11} 30T${218 + i * 9} 89M${561 + i * 11} 480Q${585 + i * 7} ${410 - i * 8} ${685 + i * 7} ${432 - i * 8}T832 ${367 - i * 8}`} fill="none" stroke="#cbd5bf" strokeWidth=".85" />))}
    {tx(sectors.map((s, k) => <g key={k} transform={`translate(${s.x} ${s.y}) rotate(${s.r})`}>
      {tx(Array.from({
        length: s.c * s.n
      }, (_, i) => {
        const x = i % s.c * s.w,
          y = Math.floor(i / s.c) * s.h,
          seed = (i * 13 + k * 7) % 19;
        return <g key={i} transform={`translate(${x} ${y})`}><rect width={s.w - 3} height={s.h - 3} rx="1" fill={seed % 8 === 0 ? '#dfe7d7' : seed % 3 === 0 ? '#e9e3d6' : '#ebe7dc'} stroke="#faf8ef" strokeWidth="1" />{tx(seed % 8 !== 0 && <><rect x="3" y="3" width={s.w - 10 - seed % 5} height={s.h - 10} rx="1" fill="#dedbd0" />{tx(seed % 2 === 0 && <rect x={s.w - 9} y="5" width="4" height={s.h - 10} fill="#e1ddd1" />)}</>)}</g>;
      }))}
    </g>))}
    <path d="M226 152l67-31 37 21-4 59-72 31-37-29Z M658 89l74-12 34 33-18 56-69 11-26-34Z M87 319l64-18-16 58-58 17-15-26Z" fill="#dbe5d5" stroke="#f7f6ee" strokeWidth="4" />
    <path d="M232 185l71-40m-55 64 70-32m350-43 80-28m-63 52 67-27" fill="none" stroke="#f4f3eb" strokeWidth="2" />
    <rect x="686" y="104" width="45" height="24" rx="7" fill="#c6d8c4" stroke="#f4f3eb" transform="rotate(-12 686 104)" />
    {tx(major.map((m, i) => <g key={m.name}><path d={m.d} fill="none" stroke="#d4cdb9" strokeWidth={i < 2 ? 13 : 10} /><path d={m.d} fill="none" stroke={i < 2 ? '#faf2d9' : '#fffcf4'} strokeWidth={i < 2 ? 10 : 7} /></g>))}
    {tx(condition && <g fill="none" strokeWidth="4" strokeLinecap="round" opacity=".84"><path d="M290 269Q344 253 386 233T483 212" stroke="#b7644b" /><path d="M610 130Q609 169 624 209" stroke="#b98d4b" /><path d="M178 289Q176 327 163 351" stroke="#887491" /><path d="M439 374Q486 359 528 341" stroke="#b98d4b" /></g>)}
    {tx(major.map(m => <g key={m.name}>{tx(road === m.name && <path d={m.d} fill="none" stroke="#3e6955" strokeWidth="5" />)}{tx(onRoad && <path d={m.d} fill="none" stroke="transparent" strokeWidth="19" className="cursor-pointer hover:stroke-[#54816975]" onClick={() => onRoad(m.name)} />)}</g>))}
    <g fill="#525d50" stroke="#f5f2e7" strokeWidth="3" paintOrder="stroke" fontSize="12" fontWeight="650" textAnchor="middle" pointerEvents="none">
      <text x="277" y="168" letterSpacing="1.1">{tx("CENTRAL CAMPUS")}</text><text x="675" y="95" letterSpacing="1">{tx("NORTH CAMPUS")}</text><text x="694" y="305" letterSpacing="1">{tx("EAST DISTRICT")}</text><text x="105" y="263" letterSpacing="1">{tx("WEST DISTRICT")}</text>
      <text x="278" y="277" transform="rotate(-15 278 277)">{tx("University Avenue")}</text><text x="527" y="308" transform="rotate(-71 527 308)">{tx("Research Park Dr.")}</text><text x="163" y="168" transform="rotate(61 163 168)">{tx("West Loop")}</text><text x="380" y="57" transform="rotate(12 380 57)">{tx("North Ring Road")}</text><text x="719" y="324" transform="rotate(63 719 324)">{tx("East Gate Road")}</text><text x="290" y="404">{tx("College Quarter")}</text>
    </g>
  </svg>;
}
function MapView({
  items,
  selected,
  onSelect,
  road,
  setRoad,
  query,
  setQuery,
  plan = false,
  mini = false
}: {
  items: Issue[];
  selected?: Issue;
  onSelect?: (i: Issue) => void;
  road?: string;
  setRoad?: (s: string) => void;
  query?: string;
  setQuery?: (s: string) => void;
  plan?: boolean;
  mini?: boolean;
}) {
  const {
    t: tx
  } = useLocale();
  const [zoom, Z] = useState(1),
    [focus, F] = useState<[number, number]>([50, 50]),
    [layers, L] = useState(false),
    [condition, C] = useState(true);
  useEffect(() => {
    if (selected) {
      F([selected.x, selected.y]);
    }
  }, [selected?.id]);
  function choose(i: Issue) {
    onSelect?.(i);
    F([i.x, i.y]);
    Z(v => Math.max(v, 1.13));
  }
  return <div className={`relative isolate overflow-hidden bg-[#eeebe1] ${mini ? 'min-h-[230px] rounded-xl' : 'min-h-[430px] sm:min-h-[480px] lg:min-h-[518px] rounded-b-2xl'}`}>
    <div className="absolute inset-0 motion-safe:transition-transform motion-safe:duration-300" style={{
      transform: `scale(${zoom})`,
      transformOrigin: `${focus[0]}% ${focus[1]}%`
    }}>
      <MapArt road={road} onRoad={mini ? undefined : setRoad} condition={condition} />
      {tx(plan && items.length > 1 && <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points={items.map(i => `${i.x},${i.y}`).join(' ')} fill="none" stroke="#254f41" strokeWidth=".75" strokeDasharray="1.2 .7" /></svg>)}
      {tx(items.map((i, index) => {
        const Marker = onSelect ? 'button' : 'span';
        return <Marker key={i.id} type={onSelect ? 'button' : undefined} aria-label={tx(`${i.title}, ${severity[i.level].label}`)} aria-pressed={onSelect ? selected?.id === i.id : undefined} onClick={onSelect ? () => choose(i) : undefined} className={`group absolute -translate-x-1/2 -translate-y-[81%] grid size-11 place-items-center rounded-full ${selected?.id === i.id ? 'z-20 bg-[#fff8ec] ring-2 ring-[#a5523a] shadow-lg' : 'z-10 hover:z-30 focus:z-30'}`} style={{
          left: `${i.x}%`,
          top: `${i.y}%`
        }}>
        {tx(plan ? <span className="grid size-8 place-items-center rounded-full border-2 border-white bg-forest text-sm font-bold text-white">{tx(index + 1)}</span> : <Pin level={i.level} size={selected?.id === i.id ? 32 : 30} />)}
        {tx(!mini && <span role="tooltip" className="pointer-events-none absolute bottom-[110%] left-1/2 hidden w-max max-w-40 -translate-x-1/2 rounded-lg bg-forest px-2.5 py-2 text-start text-xs font-semibold text-white group-hover:block group-focus-visible:block">{tx(i.title)}</span>)}
      </Marker>;
      }))}
      {tx(!mini && selected && items.some(i => i.id === selected.id) && zoom <= 1.18 && <div className="pointer-events-none absolute z-10 hidden -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-[#e6d8ce] bg-white px-2.5 py-1.5 text-xs font-bold text-forest shadow-sm sm:block" style={{
        left: `${selected.x}%`,
        top: `${selected.y - 9}%`
      }}>{tx(selected.id)}<span className="ms-1.5 text-[#803922]">· {tx(severity[selected.level].label)}</span></div>)}
    </div>
    {tx(!mini && <>
      {tx(setQuery && <label className="absolute start-3 top-3 flex h-11 w-[min(250px,calc(100%-75px))] items-center gap-2 rounded-lg border border-line bg-white px-3 text-muted shadow-sm"><Icon name="search" size={17} /><input aria-label={tx("Search map")} placeholder={tx("Search road or issue…")} className="min-w-0 flex-1 text-sm text-charcoal outline-offset-0 placeholder:text-muted" value={query} onChange={e => setQuery(e.target.value)} /></label>)}
      <div className="absolute end-3 top-3 flex flex-col gap-2"><button aria-label={tx("Map layers")} aria-expanded={layers} className={iconBtn} onClick={() => L(!layers)}><Icon name="layers" size={18} /></button><button aria-label={tx("Focus campus area")} className={iconBtn} onClick={() => {
          Z(1);
          F([50, 50]);
          setRoad?.('');
        }}><Icon name="target" size={18} /></button></div>
      {tx(layers && <div className="absolute end-16 top-3 z-30 rounded-lg border border-line bg-white px-3 shadow-md"><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={condition} onChange={e => C(e.target.checked)} />{tx(" Road condition overlay")}</label></div>)}
      <div className="absolute bottom-8 end-3 grid gap-1"><button className={iconBtn} aria-label={tx("Zoom in")} onClick={() => Z(v => Math.min(2.4, v + .25))}><Icon name="plus" size={16} /></button><button className={iconBtn} aria-label={tx("Zoom out")} onClick={() => Z(v => Math.max(1, v - .25))}><Icon name="minus" size={16} /></button></div>
      <div className="absolute bottom-7 start-3 rounded-lg border border-line bg-white/95 px-3 py-2 shadow-sm"><div className="mb-1 text-xs font-bold tracking-wider text-muted uppercase">{tx("Map legend")}</div><div className="flex flex-wrap gap-x-3 gap-y-1">{tx((Object.keys(severity) as Level[]).map(l => <span key={l} className="flex items-center gap-1 text-xs font-semibold"><Pin level={l} size={15} />{tx(severity[l].label)}</span>))}</div></div>
      <span className="absolute bottom-1 end-3 rounded bg-[#fdfbf5] px-1.5 text-xs text-muted">{tx(road || 'Schematic preview · not georeferenced')}</span>
      {tx(items.length === 0 && <p className="absolute left-1/2 top-1/2 -translate-x-1/2 rounded-lg bg-white px-4 py-3 text-center text-sm font-semibold shadow-sm">{tx("No issues match these filters.")}</p>)}
    </>)}
  </div>;
}
const nav = [['Dashboard', 'dashboard', 'لوحة المتابعة'], ['Map View', 'map', 'الخريطة'], ['Issues', 'issues', 'الملاحظات'], ['Report review','check','مراجعة البلاغات'], ['Add observation', 'plus', 'إضافة ملاحظة'], ['Analytics', 'analytics', 'التحليلات'], ['Maintenance Plans', 'plan', 'خطط الصيانة'], ['Reports', 'reports', 'التقارير'], ['Assistant', 'chat', 'المساعد'], ['Settings', 'settings', 'الإعدادات']];
const filterFields = [['level', 'Priority', Object.keys(severity)], ['type', 'Issue type', Object.keys(categories)], ['status', 'Status', ['Open', 'In progress', 'Reviewed', 'Resolved']], ['area', 'Campus / area', [...new Set(issues.map(i => i.area))]], ['road', 'Road / street', [...new Set(issues.map(i => i.road))]], ['date', 'Date range', ['Last 7 days', 'Last 14 days', 'Last 30 days']]] as const;
function Dialog({
  title,
  children,
  onClose
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const {
    t: tx
  } = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => {
      el?.close();
    };
  }, []);
  return <dialog ref={ref} onCancel={e => {
    e.preventDefault();
    onClose();
  }} onClick={e => {
    if (e.target === e.currentTarget) onClose();
  }} aria-label={tx(title)} className="fixed inset-0 m-auto max-h-[92dvh] w-[min(94vw,760px)] overflow-auto rounded-2xl border border-line bg-cream p-0 text-charcoal shadow-2xl backdrop:bg-[#172c24]/55"><div className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-white px-5 py-2"><h2 className="font-bold">{tx(title)}</h2><button aria-label={tx("Close dialog")} className={iconBtn} onClick={onClose}><Icon name="x" /></button></div><div className="p-4 sm:p-6">{tx(children)}</div></dialog>;
}
function IssueInfo({
  issue,
  full = false
}: {
  issue: Issue;
  full?: boolean;
}) {
  const {
    t: tx
  } = useLocale();
  const s = severity[issue.level];
  return <><div className="flex items-center justify-between gap-2"><Badge level={issue.level} /><span className="text-xs font-bold tracking-wide text-muted">{tx(issue.id)}</span></div>
    <div className="mt-3 flex items-start gap-2.5"><span className="grid size-10 shrink-0 place-items-center rounded-lg" style={{
        background: s.fill,
        color: s.ink
      }}><Icon name={issue.type.toLowerCase()} size={23} /></span><div><h3 className={`${full ? 'text-2xl' : 'text-[17px]'} font-bold leading-snug tracking-[-.02em]`}>{tx(issue.title)}</h3><p className="text-sm text-muted">{tx(categories[issue.type])}</p></div></div>
    <div className="mt-4 grid gap-2.5 border-y border-line py-3 text-sm"><div className="flex items-center gap-2 text-muted"><Icon name="location" size={16} /><span>{tx(issue.road)} · {tx(issue.area)}</span></div><div className="flex items-center gap-2 text-muted"><Icon name="plan" size={16} /><span>{tx("Sample observation ")}{tx(dateLabel(issue.days))}</span></div><div className="flex items-center justify-between"><span className="text-muted">{tx("Status")}</span><Status value={issue.status} /></div></div>
    <p className="mt-3 text-sm leading-relaxed text-muted">{tx(description[issue.type])}</p>
    <div className="mt-3 rounded-xl border border-[#eee7d9] bg-[#f9f6ee] p-3"><p className="text-sm font-bold">{tx("Recommended action")}</p><p className="mt-1 text-sm leading-relaxed text-muted">{tx(actions[issue.type])}</p></div>
    <div className="mt-3"><div className="mb-1.5 flex items-center justify-between gap-2 text-sm font-bold"><span>{tx("Maintenance priority")}</span><span style={{
          color: s.ink
        }}>{tx(issue.score)}<span className="font-medium text-muted"> / 100</span></span></div><div className="h-1.5 overflow-hidden rounded-full bg-[#eeeae2]" role="meter" aria-label={tx("Maintenance priority")} aria-valuenow={issue.score} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full" style={{
          width: `${issue.score}%`,
          background: s.color
        }} /></div></div></>;
}
function Table({
  items,
  open,
  add
}: {
  items: Issue[];
  open: (i: Issue) => void;
  add?: (i: Issue) => void;
}) {
  const {
    t: tx
  } = useLocale();
  return <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-start text-sm"><thead className="bg-[#f4f5ef] text-muted"><tr>{tx(['Issue / road', 'Priority', 'Status', 'Score', ...(add ? ['Plan'] : [])].map(t => <th key={t} scope="col" className="px-4 py-3 font-semibold">{tx(t)}</th>))}</tr></thead><tbody>{tx(items.map(i => <tr key={i.id} className="border-t border-line"><td className="px-4 py-1"><button onClick={() => open(i)} className="flex min-h-12 items-center gap-2 text-start font-bold hover:underline"><Icon name={i.type.toLowerCase()} size={17} /><span>{tx(i.road)}<span className="block font-normal text-muted">{tx(i.id)} · {tx(categories[i.type])}</span></span></button></td><td className="px-4"><Badge level={i.level} /></td><td className="px-4"><Status value={i.status} /></td><td className="px-4 font-bold">{tx(i.score)}</td>{tx(add && <td className="px-4"><button className={iconBtn} aria-label={tx(`Add ${i.id} to plan`)} onClick={() => add(i)}><Icon name="plus" size={17} /></button></td>)}</tr>))}</tbody></table>{tx(!items.length && <p className="p-5 text-sm text-muted">{tx("No matching issues.")}</p>)}</div>;
}
const ObservationJourney = lazy(() => import('./features/observations/ObservationJourney').then(module => ({ default: module.ObservationJourney })));

export default function App() {
  const {
    t: tx,
    language,
    setLanguage
  } = useLocale();
  const arabic = language === 'ar';
  const A = (value: boolean) => setLanguage(value ? 'ar' : 'en');
  const selection = useDatasetSelection(undefined,true);
  const [observationOpened, setObservationOpened] = useState(false);
  const [serviceMapMode, setServiceMapMode] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [workspaceRevision,setWorkspaceRevision]=useState(0);
  const [publicChat,setPublicChat]=useState<ChatContext>();
  const [page, P] = useState('Map View'),
    [selected, S] = useState<string | null>(issues[0].id),
    [query, Q] = useState(''),
    [filters, F] = useState<Record<string, string>>({}),
    [filterOpen, FO] = useState(false),
    [road, R] = useState(''),
    [detail, D] = useState(false),
    [drawer, DR] = useState(false),
    [mobile, M] = useState(false),
    [notice, N] = useState(''),
    [notifications, NN] = useState(false),
    [profile, PP] = useState(false);
  const publicPage = ['Dashboard','Map View','Issues','Add observation'].includes(page);
  const liveWorkspace = selection.analysisReady && ['Dashboard','Map View','Issues','Analytics','Maintenance Plans','Reports'].includes(page);
  const serviceMap = page === 'Map View' && serviceMapMode;
  const observationEntry = page === 'Source entry';
  const [compact, CP] = useState(() => window.matchMedia('(width < 768px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(width < 768px)');
    const update = () => CP(mq.matches);
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  const [reviewed, Review] = useState<string[]>([]),
    [notes, Notes] = useState<Record<string, string[]>>({}),
    [draft, ND] = useState(''),
    [batch, B] = useState<string[]>([]),
    [team, T] = useState('Road maintenance crew'),
    [generated, G] = useState(false),
    [nearby, NB] = useState(false);
  const data = issues.map(i => reviewed.includes(i.id) ? {
    ...i,
    status: 'Reviewed'
  } : i);
  const shown = filterIssues(data, filters, query, tx);
  const issue = (detail ? data : shown).find(i => i.id === selected);
  const plan = data.filter(i => batch.includes(i.id)).sort((a, b) => b.score - a.score);
  const sorted = [...shown].sort((a, b) => b.score - a.score);
  const tr = (english: string, _ar: string) => tx(english);
  function go(p: string) {
    if (p === 'Assistant') {
      setChatOpen(true);
      M(false);
      return;
    }
    if (p === 'Source entry') setObservationOpened(true);
    P(p);
    M(false);
    D(false);
    DR(false);
    NN(false);
    PP(false);
    window.scrollTo(0, 0);
  }
  function pick(i: Issue, sheet = true) {
    S(i.id);
    R('');
    if (sheet) DR(true);
  }
  function detailFor(i: Issue) {
    pick(i, false);
    ND('');
    NB(false);
    D(true);
  }
  function add(i: Issue) {
    if (!batch.includes(i.id)) {
      B([...batch, i.id]);
      G(false);
    }
    N(`${i.id} added to the maintenance plan.`);
  }
  function route(i: Issue) {
    F({});
    Q('');
    go('Map View');
    S(i.id);
    R(i.road);
  }
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => N(''), 3000);
    return () => clearTimeout(t);
  }, [notice]);
  const metrics = [{
    label: 'Total Issues',
    ar: 'إجمالي الملاحظات',
    n: shown.length,
    sub: 'Across the selected area',
    name: 'issues',
    bg: '#eaf0e9',
    ink: '#315748',
    field: '',
    value: ''
  }, {
    label: 'High Priority',
    ar: 'أولوية عالية',
    n: shown.filter(i => i.level === 'High').length,
    sub: 'Require urgent attention',
    level: 'High' as Level,
    bg: '#f8ebe5',
    field: 'level',
    value: 'High'
  }, {
    label: 'Scheduled',
    ar: 'صيانة مجدولة',
    n: shown.filter(i => i.level === 'Scheduled').length,
    sub: 'Planned maintenance',
    level: 'Scheduled' as Level,
    bg: '#f8efdd',
    field: 'level',
    value: 'Scheduled'
  }, {
    label: 'Routine / Monitored',
    ar: 'متابعة دورية',
    n: shown.filter(i => i.level === 'Routine').length,
    sub: 'Under observation',
    level: 'Routine' as Level,
    bg: '#f0ebf2',
    field: 'level',
    value: 'Routine'
  }, {
    label: 'Resolved Issues',
    ar: 'ملاحظات مغلقة',
    n: shown.filter(i => i.status === 'Resolved').length,
    sub: 'Maintenance completed',
    name: 'check',
    bg: '#eaf0e9',
    ink: '#315748',
    field: 'status',
    value: 'Resolved'
  }];
  const active = Object.values(filters).filter(Boolean).length;
  const filterControl = (field: typeof filterFields[number]) => <label key={field[0]} className="grid gap-1.5 text-sm font-semibold">{tx(field[1])}<select className="min-h-11 min-w-0 rounded-lg border border-line bg-white px-2 text-sm font-normal" value={filters[field[0]] || ''} onChange={e => F({
      ...filters,
      [field[0]]: e.target.value
    })}><option value="">{tx("All")}</option>{tx(field[2].map(v => <option key={v} value={v}>{tx(field[0] === 'type' ? categories[v as Category] : field[0] === 'level' ? severity[v as Level].label : v)}</option>))}</select></label>;
  function exportReport() {
    const csv = ['Data kind,ID,Road,Category,Priority,Status,Score', ...sorted.map(i => ['design_preview', i.id, i.road, categories[i.type], i.level, i.status, i.score].join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], {
      type: 'text/csv'
    }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mirqab-design-preview.csv';
    a.click();
    URL.revokeObjectURL(url);
    N('Issue report downloaded.');
  }
  if (page === 'Landing') return <><LandingPage onEnter={() => go('Map View')} onAsk={() => setChatOpen(true)} /><ChatAssistant context={publicPage?publicChat:selection.chatContext} selectionScope={publicPage?JSON.stringify(publicChat):selection.scope} open={chatOpen} onClose={() => setChatOpen(false)} /></>;
  return <div className="min-h-screen bg-cream text-charcoal">
    {tx(mobile && <button aria-label={tx("Close navigation")} className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => M(false)} />)}
    <aside aria-label={tx("Main navigation")} className={`fixed inset-y-0 start-0 z-50 flex w-[228px] flex-col overflow-y-auto bg-forest text-[#f8f8ee] ${mobile ? 'flex' : 'hidden lg:flex'}`}>
      <button className="mx-5 mt-6 mb-7 flex min-h-11 items-center text-start" onClick={() => go('Landing')} aria-label={tx("MIRQAB landing page")}><Logo /></button>
      <div className="mx-4 mb-6 flex items-center gap-2.5 rounded-xl border border-[#547064] bg-[#2e493e] p-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#456253] text-[#e3e8da]"><Icon name="location" size={17} /></span><div><p className="text-sm font-bold">{tx("Campus Workspace")}</p><p className="text-xs text-[#d3dfd3]">{tx("Infrastructure monitoring")}</p></div></div>
      <p className="mx-6 mb-2 text-xs font-bold tracking-[.13em] text-[#c6d4c9]">{tx("WORKSPACE")}</p>
      <nav className="grid gap-1 px-3">{tx(nav.map(([label, icon, ar]) => <button key={label} aria-current={page === label ? 'page' : undefined} onClick={() => go(label)} className={`relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-start text-sm font-medium ${page === label ? 'bg-[#3d5c4e] text-white before:absolute before:inset-y-2.5 before:left-0 before:w-[3px] before:rounded-r before:bg-[#c4d0ad]' : 'text-[#dfebe2] hover:bg-[#314d42]'}`}><Icon name={icon} size={18} />{tx(label === 'Settings' ? 'Project administration' : label === 'Add observation' ? 'Report a problem' : tr(label, ar))}{tx(page === label && <span className="ms-auto"><Icon name="chevron" size={15} /></span>)}</button>))}</nav>
      <div className="mt-auto px-4 pb-4 pt-8"><div className="relative isolate overflow-hidden rounded-xl border border-[#4e6c5d] bg-[#2c483c] p-3"><svg aria-hidden="true" viewBox="0 0 160 85" className="pointer-events-none absolute right-[-16px] bottom-[-23px] -z-10 w-36 text-[#688475]">{tx(Array.from({
              length: 9
            }, (_, i) => <ellipse key={i} cx={109} cy={61} rx={20 + i * 9} ry={8 + i * 5} fill="none" stroke="currentColor" strokeWidth=".55" transform="rotate(-25 109 61)" />))}</svg><p className="text-sm font-bold">{tx("Mirqab GIS")}</p><p className="mt-1 text-xs text-[#d3dfd3]">{tx("Campus monitoring prototype")}</p></div><button onClick={() => go('Landing')} className="mt-2 flex min-h-11 items-center gap-2 px-2 text-sm text-[#e0eae0] hover:underline"><Icon name="exit" size={17} />{tx(" Back to landing")}</button></div>
    </aside>
    <div className="lg:ms-[228px]">
      <header className="relative z-30 flex min-h-[66px] flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 text-sm"><button aria-label={tx("Open navigation")} aria-expanded={mobile} onClick={() => M(!mobile)} className={`${iconBtn} lg:hidden`}><Icon name="menu" size={19} /></button><span className="hidden text-muted sm:inline">{tx("Workspace")}</span><span className="hidden text-muted sm:inline"><Icon name="chevron" size={13} /></span><span className="font-bold text-forest" lang={arabic ? 'ar' : undefined}>{tx(page === 'Settings' ? 'Project administration' : page === 'Add observation' ? 'Report a problem' : page)}</span></div>
        <div className="flex items-center gap-1.5 sm:gap-3"><button type="button" aria-label={tx("Project administration")} title={tx("Project administration")} onClick={() => go('Settings')} className={iconBtn}><Icon name="layers" size={18}/></button><LanguageToggle /><button disabled={publicPage || liveWorkspace || serviceMap || observationEntry} className={`${iconBtn} relative disabled:opacity-40`} aria-label={tx("Notifications")} aria-expanded={notifications} onClick={() => {
            NN(!notifications);
            PP(false);
          }}><Icon name="bell" size={18} /><span className="absolute end-2.5 top-2 size-1.5 rounded-full bg-[#ad573d]" /></button><button aria-label={tx("Workspace profile")} aria-expanded={profile} onClick={() => {
            PP(!profile);
            NN(false);
          }} className="flex min-h-11 items-center gap-2 rounded-lg px-1 sm:px-2 hover:bg-[#eef2ec]"><span className="grid size-8 place-items-center rounded-full bg-[#e1ebdf] text-xs font-bold text-forest">{tx("AM")}</span><span className="hidden text-sm font-bold sm:inline">{tx("Asset Manager")}</span><span className="hidden sm:inline"><Icon name="down" size={14} /></span></button></div>
        {tx((notifications || profile) && <div className={`${card} absolute end-3 top-[calc(100%+7px)] z-40 w-[min(300px,94vw)] p-4`}><p className="font-bold">{tx(notifications ? 'Workspace notifications' : 'Asset Manager')}</p>{tx(notifications ? <><p className="my-2 text-sm text-muted">{tx(data.filter(i => i.level === 'High' && i.status === 'Open').length)}{tx(" high-priority issues need review.")}</p><button className={secondary} onClick={() => {
              F({
                level: 'High',
                status: 'Open'
              });
              go('Issues');
            }}>{tx("View urgent issues")}</button></> : <><p className="my-2 text-sm text-muted">{tx("Campus Workspace · Demo session")}</p><button className={secondary} onClick={() => go('Settings')}>{tx("Workspace settings")}</button></>)}</div>)}
      </header>
      <main className="mx-auto max-w-[1680px] px-3 pb-6 pt-5 sm:px-6 sm:pt-6">
{!publicPage && <div role="note" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dfd4b8] bg-[#fbf4e2] px-4 py-3 text-sm text-[#695329]"><div><strong>{tx(page==='Report review'?'Reviewer workspace':liveWorkspace ? (selection.selected?.state === "simulation" ? "Simulation · no field survey" : "Source-backed workspace") : observationEntry ? "Observation draft" : serviceMap ? "Service map" : "Design preview")}</strong><p className="mt-1 text-xs leading-5">{tx(page==='Report review'?'Review decisions are saved to the database with reviewer identity and time.':liveWorkspace ? "Connected services use the selected snapshot. Evidence status stays visible." : observationEntry ? "Your record stays a draft until the service confirms receipt." : serviceMap ? "Service records require an approved data version and study area. The preview is available separately." : "Sample records, scores and a schematic map — not verified campus observations.")}</p></div><button onClick={() => setChatOpen(true)} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-white px-3 font-semibold text-forest"><Icon name="chat" size={17} />{tx(" Ask Mirqab")}</button></div>}
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div><p className="mb-1.5 flex items-center gap-2 text-xs font-bold tracking-[.13em] text-[#466653] uppercase"><span className="size-1.5 rounded-full bg-[#60836a]" />{tx(tr('Infrastructure intelligence', 'رصد البنية التحتية'))}</p><h1 className="text-[30px] leading-tight font-bold tracking-[-.045em] text-forest sm:text-[34px]" lang={arabic ? 'ar' : undefined}>{tx(page === 'Dashboard' ? tr('Maintenance Overview', 'نظرة عامة على الصيانة') : page === 'Settings' ? 'Project administration' : page === 'Add observation' ? 'Report a problem' : page)}</h1><p className="mt-1 text-sm text-muted">{tx(page === 'Dashboard' ? 'Monitor, prioritize, and manage road and sidewalk conditions.' : ({
                'Map View': 'Explore campus roads and inspect individual issues.',
                Issues: 'Review and compare road and sidewalk observations.',
                'Add observation': 'Choose a location, describe the problem and send it for review.',
                Analytics: 'Understand where maintenance is needed and why.',
                'Maintenance Plans': 'Group issues into a prioritized work package.',
                Reports: 'Review and export the current issue selection.',
                Settings: 'Configure this prototype workspace.'
              } as Record<string, string>)[page])}</p></div>
          {tx(!publicPage && !liveWorkspace && !serviceMap && ['Dashboard', 'Map View', 'Issues', 'Analytics', 'Reports'].includes(page) && <div className="flex flex-wrap gap-2"><label className="flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-forest"><Icon name="location" size={17} /><select aria-label={tx("Filter campus area")} className="max-w-[145px] bg-white" value={filters.area || ''} onChange={e => F({
                ...filters,
                area: e.target.value
              })}><option value="">{tx("All campus areas")}</option>{tx(filterFields[3][2].map(a => <option key={a} value={a}>{tx(a)}</option>))}</select></label><button aria-expanded={filterOpen} onClick={() => FO(!filterOpen)} className={secondary}><Icon name="filter" size={17} />{tx(" Filters")}{tx(active > 0 && <span className="rounded-full bg-forest px-1.5 text-xs text-white">{tx(active)}</span>)}</button></div>)}
        </div>
        {!publicPage && liveWorkspace && <LiveWorkspace key={selection.scope} selection={selection} page={page} onChooseData={() => go('Settings')}/>}
        <div hidden={page!=='Report review'}><ReportReview active={page==='Report review'} onReviewed={()=>setWorkspaceRevision(v=>v+1)}/></div>
        <PublicWorkspace selection={selection} page={page} onNavigate={go} onContext={setPublicChat} onAsk={()=>setChatOpen(true)} refreshKey={workspaceRevision}/>
        {observationOpened && <div hidden={!observationEntry}><Suspense fallback={<p role="status">{tx('Opening observation journey…')}</p>}>
          <ObservationJourney dataset={selection.selected} selectionScope={selection.scope} active={observationEntry} onChooseData={() => go('Settings')}/>
        </Suspense></div>}
        {!publicPage && !liveWorkspace && page === 'Map View' && <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={tx('Map display mode')}>
          {[false, true].map(live => <button key={String(live)} aria-pressed={serviceMapMode === live}
            onClick={() => { setServiceMapMode(live); D(false); DR(false); NN(false); PP(false); }}
            className={`${secondary} ${serviceMapMode === live ? 'ring-2 ring-forest' : ''}`}>{tx(live ? 'Service map' : 'Design preview')}</button>)}
        </div>}
        {!publicPage && !liveWorkspace && serviceMap && <ServiceMapPanel selection={selection.mapSelection} selectionScope={selection.scope} onChooseData={() => go('Settings')}/>}
        {tx(!publicPage && !liveWorkspace && !serviceMap && filterOpen && ['Dashboard', 'Map View', 'Issues', 'Analytics', 'Reports'].includes(page) && <section aria-label={tx("Issue filters")} className={`${card} mb-4 p-4`}><div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{tx(filterFields.map(filterControl))}</div><div className="mt-2 flex flex-wrap items-center gap-2 text-sm"><span className="font-semibold text-muted">{tx("Quick filters:")}</span>{tx((Object.keys(severity) as Level[]).map(l => <button key={l} aria-pressed={filters.level === l} onClick={() => F({
              ...filters,
              level: filters.level === l ? '' : l
            })} className={`flex min-h-11 items-center gap-1 rounded-lg border px-2 ${filters.level === l ? 'border-forest bg-[#eaf0e9]' : 'border-line'}`}><Pin level={l} size={16} />{tx(severity[l].label)}</button>))}{tx((Object.keys(categories) as Category[]).map(c => <button key={c} aria-pressed={filters.type === c} onClick={() => F({
              ...filters,
              type: filters.type === c ? '' : c
            })} className={`flex min-h-11 items-center gap-1 rounded-lg border px-2 ${filters.type === c ? 'border-forest bg-[#eaf0e9]' : 'border-line'}`}><Icon name={c.toLowerCase()} size={16} />{tx(categories[c])}</button>))}<button className={`${secondary} ms-auto`} onClick={() => {
              F({});
              Q('');
            }}>{tx("Clear filters")}</button></div></section>)}
        {tx(!publicPage && !liveWorkspace && page === 'Dashboard' && <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">{tx(metrics.map(m => <button key={m.label} aria-pressed={m.field ? filters[m.field] === m.value : undefined} onClick={() => {
            if (m.field) F({
              ...filters,
              [m.field]: filters[m.field] === m.value ? '' : m.value
            });else {
              F({});
              Q('');
            }
          }} className={`${card} min-w-0 p-3 text-start hover:border-[#8ca594] sm:p-4 ${m.field && filters[m.field] === m.value ? 'ring-2 ring-forest' : ''}`}><span className="flex items-center justify-between gap-1"><span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{
                background: m.bg,
                color: m.ink
              }}>{tx(m.level ? <Pin level={m.level} size={22} /> : <Icon name={m.name!} size={19} />)}</span><span className="text-[28px] leading-none font-bold tracking-[-.05em] text-forest">{tx(m.n)}</span></span><span className="mt-2 block text-sm font-bold">{tx(tr(m.label, m.ar))}</span><span className="mt-0.5 block text-sm leading-tight text-muted">{tx(m.sub)}</span></button>))}</div>)}
        {tx(!publicPage && !liveWorkspace && !serviceMap && ['Dashboard', 'Map View'].includes(page) && <>
          <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_285px] xl:grid-cols-[minmax(0,1fr)_322px]">
            <section className={`${card} min-w-0 overflow-hidden`} aria-label={tx("Interactive campus map")}><div className="flex min-h-[57px] flex-wrap items-center justify-between gap-1.5 px-4 py-1.5"><div className="flex items-center gap-2.5"><span className="text-forest"><Icon name="map" size={19} /></span><h2 className="font-bold tracking-[-.02em]">{tx(tr('Infrastructure Map', 'خريطة البنية التحتية'))}</h2></div><div className="flex items-center gap-2"><span className="rounded-full bg-[#ebf0e9] px-2.5 py-1 text-xs font-bold text-[#365847]">{tx(shown.length)}{tx(" visible")}</span>{tx(page === 'Dashboard' && <button className="grid size-11 place-items-center rounded-lg text-forest hover:bg-[#eef2ec]" aria-label={tx("Open map view")} onClick={() => go('Map View')}><Icon name="expand" size={17} /></button>)}</div></div><MapView items={shown} selected={issue} road={road} setRoad={R} query={query} setQuery={Q} onSelect={pick} /></section>
            <section className={`${card} min-w-0`} aria-label={tx("Selected issue")}><div className="flex min-h-[57px] items-center justify-between border-b border-line px-4"><div className="flex items-center gap-2 font-bold text-forest"><Icon name="issues" size={19} />{tx(tr('Issue Details', 'تفاصيل الملاحظة'))}</div>{tx(issue && <button className="grid size-11 place-items-center rounded-lg text-muted hover:bg-[#eef2ec]" aria-label={tx("Clear selected issue")} onClick={() => S(null)}><Icon name="x" size={16} /></button>)}</div><div className="p-4">{tx(issue ? <><IssueInfo issue={issue} /><button onClick={() => detailFor(issue)} className={`${primary} mt-4 w-full justify-between`}>{tx("View full details ")}<Icon name="arrow" size={17} /></button></> : <p className="text-sm leading-relaxed text-muted">{tx("Select an issue on the map or in the list to see its condition and recommended action.")}</p>)}</div></section>
          </div>
          <section className={`${card} mt-5 overflow-hidden`}><div className="flex min-h-14 items-center justify-between gap-2 px-4"><h2 className="font-bold text-forest">{tx("Priority watchlist")}</h2><button className={secondary} onClick={() => go('Issues')}>{tx("View all issues ")}<Icon name="arrow" size={16} /></button></div><div className="grid gap-2 p-3 pt-0 sm:grid-cols-3">{tx(sorted.slice(0, 3).map(i => <button key={i.id} aria-pressed={selected === i.id} className="flex min-h-14 items-center gap-2 rounded-lg border border-line p-2 text-start hover:bg-[#f2f5ef] aria-pressed:border-forest" onClick={() => {
                pick(i);
                window.scrollTo(0, 0);
              }}><Pin level={i.level} size={23} /><span className="text-sm font-bold">{tx(i.road)}<span className="block text-xs font-medium text-muted">{tx(i.id)} · {tx(i.score)}/100</span></span></button>))}</div></section>
        </>)}
        {tx(!publicPage && !liveWorkspace && ['Issues', 'Reports'].includes(page) && <section className={`${card} overflow-hidden`}><div className="flex flex-wrap items-center justify-between gap-2 p-4"><h2 className="font-bold text-forest">{tx(shown.length)}{tx(" matching issues")}</h2><div className="flex flex-wrap gap-2"><label className="flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 text-muted"><Icon name="search" size={17} /><input aria-label={tx("Search issues")} value={query} onChange={e => Q(e.target.value)} placeholder={tx("Find an issue…")} className="w-36 text-sm" /></label>{tx(page === 'Reports' && <button className={primary} onClick={exportReport}>{tx("Download CSV")}</button>)}</div></div><Table items={sorted} open={detailFor} add={page === 'Issues' ? add : undefined} /></section>)}
        {tx(!publicPage && !liveWorkspace && page === 'Analytics' && <><div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">{tx([['Average maintenance score', shown.length ? `${Math.round(shown.reduce((n, i) => n + i.score, 0) / shown.length)} / 100` : '—'], ['Issues near campus', shown.filter(i => i.area.includes('Campus')).length], ['Most common issue type', shown.length ? Object.values(categories).find((_, index) => Object.keys(categories)[index] === Object.keys(categories).sort((a, b) => shown.filter(i => i.type === b).length - shown.filter(i => i.type === a).length)[0]) : '—']].map(([label, v]) => <div key={label} className={`${card} p-4`}><p className="text-sm font-semibold text-muted">{tx(label)}</p><p className="mt-1 text-2xl font-bold text-forest">{tx(v)}</p></div>))}</div>
          <div className="mb-4 grid gap-4 md:grid-cols-2">
            <section className={`${card} p-5`}><h2 className="font-bold text-forest">{tx("Priority distribution")}</h2><div className="mt-4 flex flex-wrap items-center gap-5"><div aria-hidden="true" className="grid size-28 place-items-center rounded-full" style={{
                  background: shown.length ? `conic-gradient(${severity.High.color} 0 ${100 * shown.filter(i => i.level === 'High').length / shown.length}%, ${severity.Scheduled.color} 0 ${100 * shown.filter(i => i.level !== 'Routine').length / shown.length}%, ${severity.Routine.color} 0)` : '#e8ebe5'
                }}><span className="grid size-20 place-items-center rounded-full bg-white text-2xl font-bold text-forest">{tx(shown.length)}</span></div><div className="grid gap-1">{tx((Object.keys(severity) as Level[]).map(l => <div key={l} className="flex items-center gap-2 text-sm"><Pin level={l} size={18} />{tx(severity[l].label)} <b>{tx(shown.filter(i => i.level === l).length)}</b></div>))}</div></div><p className="mt-4 text-sm text-muted">{tx(shown.filter(i => i.status !== 'Resolved').length)}{tx(" unresolved · ")}{tx(shown.filter(i => i.status === 'Resolved').length)}{tx(" resolved")}</p></section>
            <section className={`${card} p-5`}><h2 className="font-bold text-forest">{tx("Top roads needing maintenance")}</h2><div className="mt-3 grid gap-2">{tx(sorted.filter(i => i.status !== 'Resolved').slice(0, 4).map(i => <div key={i.id}><div className="mb-1 flex justify-between gap-2 text-sm"><span>{tx(i.road)}</span><b>{tx(i.score)}</b></div><div className="h-2 rounded-full bg-[#f2efe9]"><div className="h-2 rounded-full" style={{
                      width: `${i.score}%`,
                      background: severity[i.level].color
                    }} /></div></div>))}{tx(!sorted.some(i => i.status !== 'Resolved') && <p className="text-sm text-muted">{tx("No unresolved issues match the filters.")}</p>)}</div></section>
            <section className={`${card} p-5`}><h2 className="font-bold text-forest">{tx("Observations by week")}</h2><div className="mt-4 grid gap-2">{tx([0, 7, 14].map((d, k) => {
                  const count = shown.filter(i => i.days >= d && i.days < d + 7).length;
                  return <div key={d} className="grid grid-cols-[100px_1fr_20px] items-center gap-2 text-sm"><span>{tx(['This week', '1 week ago', '2 weeks ago'][k])}</span><span className="h-2 rounded-full bg-[#eef1eb]"><span className="block h-full rounded-full bg-[#527461]" style={{
                        width: `${count / Math.max(1, shown.length) * 100}%`
                      }} /></span><b>{tx(count)}</b></div>;
                }))}</div></section>
            <section className={`${card} p-5`}><h2 className="font-bold text-forest">{tx("Issue clusters by area")}</h2><div className="mt-3 grid grid-cols-2 gap-2">{tx(filterFields[3][2].map(a => <button key={a} className={`${secondary} justify-between text-start`} onClick={() => F({
                  ...filters,
                  area: filters.area === a ? '' : a
                })} aria-pressed={filters.area === a}>{tx(a)}<b>{tx(shown.filter(i => i.area === a).length)}</b></button>))}</div></section>
          </div><section className={`${card} overflow-hidden`}><h2 className="p-4 font-bold text-forest">{tx("Maintenance priority ranking")}</h2><Table items={sorted} open={detailFor} /></section></>)}
        {tx(!publicPage && !liveWorkspace && page === 'Maintenance Plans' && <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(250px,.65fr)]"><section className={`${card} overflow-hidden`}><h2 className="p-4 font-bold text-forest">{tx("Work package route")}</h2><MapView items={plan} plan onSelect={detailFor} /></section><section className={`${card} self-start p-4`}><h2 className="font-bold text-forest">{tx("Selected issues (")}{tx(plan.length)})</h2><p className="mt-1 text-sm text-muted">{tx("Stops are ordered by maintenance priority.")}</p><label className="mt-4 grid gap-1 text-sm font-bold">{tx("Add an issue")}<select aria-label={tx("Add an issue to plan")} className="min-h-11 w-full rounded-lg border border-line px-2 font-normal" value="" onChange={e => {
                const i = data.find(i => i.id === e.target.value);
                if (i) add(i);
              }}><option value="">{tx("Choose an issue…")}</option>{tx(data.filter(i => !batch.includes(i.id)).map(i => <option key={i.id} value={i.id}>{tx(i.road)} · {tx(i.score)}</option>))}</select></label><div className="mt-3 grid gap-2">{tx(plan.map((i, k) => <div key={i.id} className="flex items-center gap-2 rounded-lg border border-line px-2 py-1 text-sm"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#e6eee5] font-bold text-forest">{tx(k + 1)}</span><button className="min-h-11 flex-1 text-start font-semibold hover:underline" onClick={() => detailFor(i)}>{tx(i.road)}<span className="block text-xs text-muted">{tx(i.score)} / 100</span></button><button className={iconBtn} aria-label={tx(`Remove ${i.id}`)} onClick={() => {
                  B(batch.filter(x => x !== i.id));
                  G(false);
                }}><Icon name="x" size={16} /></button></div>))}</div><label className="mt-4 grid gap-1 text-sm font-semibold">{tx("Assign batch to")}<select className="min-h-11 rounded-lg border border-line px-2 font-normal" value={team} onChange={e => {
                T(e.target.value);
                G(false);
              }}><option value={"Road maintenance crew"}>{tx("Road maintenance crew")}</option><option value={"Sidewalk repair crew"}>{tx("Sidewalk repair crew")}</option><option value={"Campus facilities"}>{tx("Campus facilities")}</option></select></label><button disabled={!plan.length} className={`${primary} mt-4 w-full disabled:cursor-not-allowed disabled:bg-[#607067]`} onClick={() => G(true)}><Icon name="route" size={17} />{tx(" Generate Plan")}</button>{tx(generated && <div role="status" className="mt-3 rounded-lg bg-[#e6eee5] p-3 text-sm text-forest"><b>{tx("Work package ready")}</b><p>{tx(plan.length)}{tx(" stops assigned to ")}{tx(team)}{tx(". Route is illustrative; plans are kept for this session only.")}</p></div>)}</section></div>)}
        {page === 'Settings' && <div className="mb-4 space-y-4"><DataSelectionPanel selection={selection}/><section className={`${card} p-5`}><h2 className="font-bold text-forest">{tx('Report review')}</h2><p className="mt-2 text-sm leading-7 text-muted">{tx('Open the reviewer workspace to check report location, evidence, duplicates and priority factors, then record a final decision.')}</p><button className={`${secondary} mt-3`} onClick={()=>go('Report review')}>{tx('Open review workspace')}</button></section><button className={secondary} onClick={() => go('Source entry')}>{tx('Advanced source entry')}</button></div>}
        {tx(page === 'Settings' && <section className={`${card} max-w-2xl p-5`}><h2 className="font-bold text-forest">{tx("Workspace preferences")}</h2><p className="my-3 text-sm text-muted">{tx("Choose one language for the entire interface. Sample observations, notes, and work packages are kept only during this session.")}</p><button className={secondary} aria-pressed={arabic} onClick={() => A(!arabic)}><Icon name="globe" size={17} />{tx('Change language')}</button><button className={`${secondary} ms-2`} onClick={() => go('Style Guide')}>{tx("Open style guide")}</button></section>)}
        {tx(page === 'Style Guide' && <section className={`${card} grid gap-5 p-5`}><div><h2 className="text-xl font-bold text-forest">{tx("MIRQAB design system")}</h2><p className="text-sm text-muted">{tx("Montserrat for English and Cairo for Arabic.")}</p></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{tx([['Creamy white', '#FAF9F5'], ['Deep forest', '#243B32'], ['Muted sage', '#899983'], ['Oxide terracotta', '#AD573D'], ['Warm sand', '#D8C9A8']].map(([label, color]) => <div key={label} className="rounded-lg border border-line p-2 text-sm"><div className="mb-2 h-12 rounded-md border border-line" style={{
                background: color
              }} /><b>{tx(label)}</b><p className="text-muted">{tx(color)}</p></div>))}</div><div className="flex flex-wrap gap-3">{tx((Object.keys(severity) as Level[]).map(l => <div key={l} className="flex items-center gap-1"><Pin level={l} /><Badge level={l} /></div>))}{tx(Object.entries(categories).map(([k, v]) => <div key={k} className="flex items-center gap-1 text-sm"><Icon name={k.toLowerCase()} />{tx(v)}</div>))}</div><div className="flex flex-wrap items-center gap-2"><button className={primary} onClick={() => go('Dashboard')}>{tx("Primary action")}</button><button className={secondary} onClick={() => go('Settings')}>{tx("Secondary action")}</button><Status value="Resolved" /><Status value="In progress" /><Status value="Open" /></div></section>)}
      </main>
    </div>
    {tx(!publicPage && !liveWorkspace && !serviceMap && compact && drawer && issue && !detail && ['Dashboard', 'Map View'].includes(page) && <Dialog title={tx("Issue details")} onClose={() => DR(false)}><IssueInfo issue={issue} /><button className={`${primary} mt-4 w-full`} onClick={() => {
        DR(false);
        detailFor(issue);
      }}>{tx("View full details ")}<Icon name="arrow" size={17} /></button></Dialog>)}
    {tx(!publicPage && !liveWorkspace && !serviceMap && detail && issue && <Dialog title={tx("Issue record")} onClose={() => D(false)}><div className="grid gap-5 sm:grid-cols-2"><IssueInfoWrapper issue={issue} /><div><MapView mini items={[issue]} selected={issue} road={issue.road} /><div className="mt-3 flex flex-wrap gap-2"><button className={secondary} onClick={() => route(issue)}><Icon name="route" size={17} />{tx(" View route")}</button><button className={secondary} aria-expanded={nearby} onClick={() => NB(!nearby)}>{tx("Compare nearby")}</button></div>{tx(nearby && <div className="mt-2 grid gap-1">{tx(data.filter(i => i.id !== issue.id && i.area === issue.area).map(i => <button key={i.id} className={`${secondary} justify-between`} onClick={() => {
              F({});
              Q('');
              detailFor(i);
            }}>{tx(i.road)} <Badge level={i.level} /></button>))}</div>)}</div></div><section className="mt-5 border-t border-line pt-4"><h3 className="font-bold text-forest">{tx("History & notes")}</h3><p className="mt-2 text-sm text-muted">{tx("Sample observation ")}{tx(dateLabel(issue.days))}{tx(" · Field inspection")}</p>{tx(reviewed.includes(issue.id) && <p className="mt-1 text-sm text-muted">{tx("Reviewed ")}{tx(dateLabel(0))}{tx(" · Asset Manager")}</p>)}{tx(notes[issue.id]?.map((n, k) => <p key={k} className="mt-2 rounded-lg bg-white p-2 text-sm">{n}</p>))}<form className="mt-3 flex flex-wrap gap-2" onSubmit={e => {
          e.preventDefault();
          if (!draft.trim()) return;
          Notes({
            ...notes,
            [issue.id]: [...(notes[issue.id] || []), draft.trim()]
          });
          ND('');
        }}><input aria-label={tx("Issue note")} value={draft} onChange={e => ND(e.target.value)} placeholder={tx("Add an inspection note…")} className="min-h-11 min-w-36 flex-1 rounded-lg border border-line bg-white px-3 text-sm" /><button className={secondary}>{tx("Save note")}</button></form></section><div className="mt-4 flex flex-wrap gap-2"><button className={secondary} disabled={issue.status === 'Resolved' || reviewed.includes(issue.id)} onClick={() => {
          Review([...reviewed, issue.id]);
          if (filters.status) F({
            ...filters,
            status: ''
          });
          N(`${issue.id} marked as reviewed.`);
        }}><Icon name="check" size={17} />{tx(issue.status === 'Resolved' ? 'Already resolved' : reviewed.includes(issue.id) ? 'Reviewed' : 'Mark as reviewed')}</button><button className={primary} onClick={() => batch.includes(issue.id) ? go('Maintenance Plans') : add(issue)}><Icon name="plus" size={17} />{tx(batch.includes(issue.id) ? 'Open maintenance plan' : 'Add to maintenance plan')}</button></div></Dialog>)}
    {!['Add observation','Report review'].includes(page) && <button type="button" aria-label={tx("Open Mirqab assistant")} aria-expanded={chatOpen} onClick={() => setChatOpen(true)} className="fixed bottom-5 end-5 z-40 inline-flex min-h-14 items-center gap-2 rounded-2xl border border-[#567161] bg-forest px-4 text-sm font-bold text-white shadow-xl hover:bg-[#35574a]"><Icon name="chat" size={23} /><span className="hidden sm:inline">{tx("Ask Mirqab")}</span></button>}
    <ChatAssistant context={publicPage?publicChat:selection.chatContext} selectionScope={publicPage?JSON.stringify(publicChat):selection.scope} open={chatOpen} onClose={() => setChatOpen(false)} />
    {tx(notice && <div role="status" className="fixed end-3 bottom-24 z-[60] max-w-[calc(100%-24px)] rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white shadow-lg">{tx(notice)}</div>)}
  </div>;
}
function IssueInfoWrapper({
  issue
}: {
  issue: Issue;
}) {
  return <div><IssueInfo issue={issue} full /></div>;
}
