import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Camera, CheckCircle2, ClipboardCheck, ChevronLeft, ChevronRight, CircleAlert, SlidersHorizontal, X, MapPin, RefreshCw, Route, Store, UsersRound } from 'lucide-react';
import { request } from '../../../core/http/httpClient.js';
import { businessDateKey, BUSINESS_ZONE } from '../../../core/businessTime.js';
import { asmKey, channels, months, statuses, trackerLink, zones } from '../calendar/fieldCalendar.js';
import { analyzeFieldDashboard, fieldBreakdown, fieldCityOptions } from './fieldDashboardAnalysis.js';
import { ShareChart } from '../../../shared/charts/ShareChart.jsx';
import '../../../shared/charts/analytics-dashboard.css';
import './field-dashboard.css';

const integer = new Intl.NumberFormat('en-IN');
const percent = new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1 });
const timestamp = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: BUSINESS_ZONE });
const count = value => value == null ? '—' : integer.format(value);
const rate = value => value == null ? '—' : percent.format(value);
const dateLabel = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' });
const date = value => dateLabel.format(new Date(value + 'T00:00:00Z'));
const trackerName = { travel: 'Travel Tracker', visibility: 'Store Visibility' };
const statusColors = { Planned: '#c18e24', Completed: '#29986f', Live: '#5186bc', Cancelled: '#b85c67', 'Not executed': '#b85c67' };
const emptyFilters = { asm: '', zone: '', city: '', brand: '', channel: '', displayType: '', store: '' };
const sortNames = (a, b) => a.localeCompare(b, 'en-IN', { sensitivity: 'base' });

function fetchYear(year, signal) {
  return Promise.all(['travel', 'visibility'].map(tracker => request(`/admin/trackers/${tracker}?year=${year}`, 'GET', undefined, true, { signal })))
    .then(([travel, visibility]) => ({ travel, visibility }));
}

function useFieldReport(year) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const key = `${year}/${revision}`;
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const update = patch => {
      if (!signal.aborted) setResult(current => ({ ...(current?.key === key ? current : { key }), ...patch }));
    };
    fetchYear(year, signal).then(data => update({ data, updated: Date.now() })).catch(error => update({ error: error.message }));
    if (year > 1900) fetchYear(year - 1, signal).then(prior => update({ prior })).catch(error => update({ priorError: error.message }));
    return () => controller.abort();
  }, [year, key]);
  return { ...(result?.key === key ? result : {}), refresh: () => setRevision(value => value + 1) };
}

function Panel({ title, subtitle, actions, children, className = '' }) {
  return <section className={'panel dashboard-panel field-panel ' + className}>
    <header className="dashboard-panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{actions && <div className="dashboard-panel-actions">{actions}</div>}</header>
    {children}
  </section>;
}

function Empty({ children }) { return <p className="dashboard-empty">{children}</p>; }

function Comparison({ current, prior }) {
  if (prior == null) return <span className="dashboard-neutral">Prior year unavailable</span>;
  if (!prior) return <span className="dashboard-neutral">{current ? 'From 0' : 'No change'} vs prior year</span>;
  const change = (current - prior) / prior;
  if (change === 0) return <span className="dashboard-neutral">Same as last year</span>;
  const Icon = change < 0 ? ArrowDownRight : ArrowUpRight;
  return <><span className="field-comparison"><Icon size={13} aria-hidden="true"/>{change > 0 ? '+' : ''}{rate(change)}</span><span>vs {count(prior)} prior year</span></>;
}

function KPI({ label, value, icon: Icon, detail, prior, progress, series }) {
  return <section className="panel dashboard-kpi" data-series={series}>
    <div><h2>{label}</h2><span className="dashboard-kpi-icon"><Icon size={18} aria-hidden="true" /></span></div>
    <strong>{progress === undefined ? count(value) : rate(progress)}</strong>
    <small>{detail}</small>
    {progress === undefined ? <small><Comparison current={value} prior={prior}/></small>
      : <span className="field-meter" aria-hidden="true"><i style={{ width: (progress ?? 0) * 100 + '%' }}/></span>}
  </section>;
}

function Filter({ label, field, filters, onFilter, options, allLabel = 'All' }) {
  return <label>{label}<select aria-label={label} value={filters[field]} onChange={event => onFilter(field, event.target.value)}>
    <option value="">{allLabel}</option>
    {filters[field] && !options.some(([id]) => id === filters[field]) && <option value={filters[field]}>{filters[field]}</option>}
    {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
  </select></label>;
}

function fieldOptions(current, prior) {
  const datasets = [current, prior].filter(Boolean);
  const travel = datasets.flatMap(data => data.travel.rows);
  const visibility = datasets.flatMap(data => data.visibility.rows);
  const all = [...travel, ...visibility];
  const people = new Map();
  for (const data of datasets) for (const person of data.travel.people ?? []) people.set(`id:${person.id}`, person.name);
  for (const row of all) people.set(asmKey(row), row.asmName || 'Unassigned');
  const values = (rows, key, fixed = []) => [...new Set([...fixed, ...rows.map(row => row[key]).filter(Boolean)])].sort(sortNames).map(value => [value, value]);
  return {
    asm: [...people].sort((a, b) => sortNames(a[1], b[1])),
    zone: values(all, 'zone', [...zones, 'Unassigned']), city: fieldCityOptions(all.map(row => row.city)).map(city => [city, city]),
    brand: values(visibility, 'brand'), channel: values(visibility, 'channel', [...channels, 'Unassigned']),
    displayType: values(visibility, 'displayType'), store: values(visibility, 'store'),
  };
}

function MonthlyTrend({ trend, month, setMonth }) {
  const [mode, setMode] = useState('coverage');
  const series = mode === 'coverage' ? [['trips', 'Trips'], ['displays', 'Displays']] : [['completed', 'Completed trips'], ['executed', 'Live or completed displays']];
  const peak = Math.max(1, ...trend.flatMap(row => series.map(([key]) => row[key])));
  const selected = trend.find(row => row.index === month);
  const scale = Math.ceil(peak / 4) * 4;
  return <Panel title="Monthly activity" 
    actions={<div className="dashboard-presets"><button aria-pressed={mode === 'coverage'} onClick={() => setMode('coverage')}>Coverage</button><button aria-pressed={mode === 'outcomes'} onClick={() => setMode('outcomes')}>Execution</button></div>}>
    <div className="field-trend-legend">
      {series.map(([key, label], i) => <span key={key}><i className={`field-series-${i}`}/>{label}</span>)}
      <small>Choose a month to filter</small>
    </div>
    <div className="field-trend-scroll" role="region" aria-label="Monthly activity chart" tabIndex={0}>
      <div className="field-trend-chart">
        <div className="field-trend-axis">{[scale, scale * .75, scale * .5, scale * .25, 0].map(tick => <span key={tick}>{count(tick)}</span>)}</div>
        <div className="field-trend-months">{trend.map(row => <button type="button" key={row.index} className="field-trend-month" aria-pressed={row.index === month}
          aria-label={`${row.month}: ${series.map(([key, label]) => label + ' ' + row[key]).join(', ')}`} onClick={() => setMonth(month === row.index ? 0 : row.index)}>
          <div className="field-trend-bars">{series.map(([key, label], i) => <span key={key} className={`field-series-${i}`} style={{ height: `${row[key] / scale * 100}%` }} title={`${label}: ${count(row[key])}`}>
            {row[key] > 0 && <small>{count(row[key])}</small>}</span>)}</div><span className="field-trend-label">{row.month}</span></button>)}</div>
      </div>
    </div>
    {selected && <p className="field-selected-month"><strong>{selected.month}</strong> · {count(selected.trips)} trips · {count(selected.displays)} displays · {count(selected.completed)} completed trips · {count(selected.executed)} executed displays <button className="plain" onClick={() => setMonth(0)}>Show all months</button></p>}
  </Panel>;
}

function StatusPanel({ tracker, rows }) {
  const share = statuses[tracker].map(name => ({ id: name, name, value: rows.filter(row => row.status === name).length }));
  return <Panel title={tracker === 'travel' ? 'Travel status' : 'Visibility status'} subtitle="Current recorded status for activities in the selected period" actions={<a href={`#${tracker}`}>View tracker <ArrowUpRight size={14}/></a>}>
    <ShareChart rows={share} totalLabel={tracker === 'travel' ? 'trips' : 'displays'} label={`${trackerName[tracker]} status mix`} empty="No activities match the filters." colorFor={id => statusColors[id]} maxSlices={Infinity}/>
  </Panel>;
}

function Breakdown({ rows, onFilter }) {
  const [dimension, setDimension] = useState('brand');
  const options = { brand: 'Brand', displayType: 'Type', channel: 'Channel', store: 'Store' };
  const groups = fieldBreakdown(rows, dimension);
  return <Panel title="Visibility mix" subtitle="Display records by brand, visibility type, sales channel or outlet" actions={<select aria-label="Visibility breakdown dimension" value={dimension} onChange={event => setDimension(event.target.value)}>{Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select>}>
    <ShareChart key={dimension} rows={groups} totalLabel="display records" label={`${options[dimension]} display share`} empty="No visibility records match the filters." maxSlices={6} renderDetail={group => <>
      <p>{count(group.executed)} of {count(group.value)} records marked Live or Completed.</p>
      {group.id !== 'Unassigned' || dimension === 'channel' ? <button className="plain" onClick={() => onFilter(dimension, group.id)}>Filter to {group.name}</button> : null}</>}/>
  </Panel>;
}

function RateCell({ part, total }) {
  const value = total ? part / total : null;
  return <div className="field-rate-cell"><strong>{rate(value)}</strong><small>{count(part)} / {count(total)}</small>{value != null && <span className="field-meter"><i style={{ width: `${value * 100}%` }}/></span>}</div>;
}

function PerformanceTable({ title, groups, dimension, onFilter, setDimension }) {
  const [sort, setSort] = useState('volume');
  const [expanded, setExpanded] = useState(false);
  const keys = { volume: 'Activity volume', trips: 'Trips', displays: 'Displays', overdue: 'Open exceptions', execution: 'Display execution rate' };
  const value = group => sort === 'volume' ? group.trips + group.displays : sort === 'overdue' ? group.overdueTrips.length + group.lateDisplays.length + group.notExecuted.length + group.missingEvidence.length : sort === 'execution' ? group.displayRate ?? -1 : group[sort];
  const ranked = [...groups].sort((a, b) => value(b) - value(a) || sortNames(a.name, b.name));
  const visible = expanded ? ranked : ranked.slice(0, 8);
  return <Panel title={title} className="field-performance" actions={<><div className="dashboard-presets">{['zone', 'asm'].map(key => <button key={key} aria-pressed={dimension === key} onClick={() => setDimension(key)}>{key === 'zone' ? 'Zone' : 'ASM'}</button>)}</div><select aria-label={`${title} sort`} value={sort} onChange={event => { setSort(event.target.value); setExpanded(false); }}>{Object.entries(keys).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></>}>
    {!groups.length ? <Empty>No activity in this selection.</Empty> : <>
      <div className="field-table-scroll" role="region" aria-label={title} tabIndex={0}><table><thead><tr><th scope="col">{dimension === 'asm' ? 'ASM' : dimension === 'zone' ? 'Zone' : 'City'}</th><th scope="col">Trips</th><th scope="col">Trip completion</th><th scope="col">Displays</th><th scope="col">Display execution</th><th scope="col">Photo evidence</th><th scope="col">Open exceptions</th></tr></thead><tbody>{visible.map(group => <tr key={group.id}>
        <th scope="row"><button className="field-drill" title={`Filter to ${group.name}`} onClick={() => onFilter(dimension, group.id)}>{group.name}</button></th>
        <td>{count(group.trips)}</td><td><RateCell part={group.completedTrips} total={group.dueTrips}/></td><td>{count(group.displays)}</td><td><RateCell part={group.executedDisplays} total={group.startedDisplays}/></td><td><RateCell part={group.evidence} total={group.executedDisplays}/></td><td><span className="field-exception-count">{count(group.overdueTrips.length + group.lateDisplays.length + group.notExecuted.length + group.missingEvidence.length)}</span></td>
      </tr>)}</tbody></table></div>
      {ranked.length > 8 && <button className="plain field-more" onClick={() => setExpanded(value => !value)}>{expanded ? 'Show top 8' : `Show all ${count(ranked.length)}`}</button>}
    </>}
  </Panel>;
}

function Exceptions({ stats }) {
  const dialog = useRef(null);
  const [reason, setReason] = useState('');
  function open(label) {
    setReason(label);
    setExpanded(false);
    dialog.current.showModal();
  }
  const [expanded, setExpanded] = useState(false);
  const measures = stats.measures;
  const items = [['Overdue trip', measures.overdueTrips.length], ['Display start overdue', measures.lateDisplays.length], ['Not executed', measures.notExecuted.length], ['Photo missing', measures.missingEvidence.length]];
  const matching = stats.exceptions.filter(item => !reason || item.reason === reason);
  const visible = expanded ? matching : matching.slice(0, 10);
  return <Panel title="Needs attention" className="field-actions-panel"
    actions={<strong className="field-total">{count(stats.exceptions.length)}</strong>}>
    <div className="field-issues">
      {items.map(([label, value], index) => {
        const Icon = [Route, Store, CircleAlert, Camera][index];
        return <button key={label} disabled={!value} onClick={() => open(label)}>
          <Icon aria-hidden="true"/><span>{label}</span><strong>{count(value)}</strong><ChevronRight aria-hidden="true"/>
        </button>;
      })}
    </div>
    <button className="field-view-all" onClick={() => open('')} disabled={!stats.exceptions.length}>
      {stats.exceptions.length ? 'View all exceptions' : 'No open exceptions'} {stats.exceptions.length > 0 && <ArrowUpRight/>}
    </button>
    <dialog className="field-dialog" ref={dialog} aria-labelledby="field-dialog-title">
      <header><h2 id="field-dialog-title">{reason || 'All exceptions'} ({count(matching.length)})</h2>
        <button aria-label="Close exceptions" onClick={() => dialog.current.close()}><X/></button>
      </header>
    {!matching.length ? <Empty>{reason ? `No ${reason.toLowerCase()} exceptions.` : 'No priority exceptions in this selection.'}</Empty> : <>
      <div className="field-table-scroll" role="region" aria-label="Action tracker records" tabIndex={0}><table><thead><tr><th>Issue</th><th>Record</th><th>User</th><th>City</th><th>Zone</th><th>Scheduled date</th><th>Tracker</th></tr></thead><tbody>{visible.map(({row, tracker, reason, date: target}) => <tr key={`${tracker}-${row.serial}-${reason}`}>
        <td><span className="field-issue">{reason}</span></td><td><strong>#{row.serial}</strong> {row.store || row.purpose || 'Trip'}</td><td>{row.asmName || '—'}</td><td>{row.city || '—'}</td><td>{row.zone || 'Unassigned'}</td><td>{date(target)}</td>
        <td><a href={trackerLink(tracker, { zone: row.zone || 'Unassigned', channel: row.channel || (tracker === 'visibility' ? 'Unassigned' : '') })}>{trackerName[tracker]} <ArrowUpRight size={13}/></a></td>
      </tr>)}</tbody></table></div>
      {matching.length > 10 && <button className="plain field-more" onClick={() => setExpanded(value => !value)}>{expanded ? 'Show first 10' : `Show all ${count(matching.length)}`}</button>}
    </>}
    </dialog>
  </Panel>;
}

export default function FieldOpsDashboard({ year, setYear }) {
  const report = useFieldReport(year);
  const [month, setMonth] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [dimension, setDimension] = useState('zone');
  const dashboard = useRef(null);
  const [filters, setFilters] = useState(emptyFilters);
  const today = businessDateKey();
  const { data, prior } = report;
  const stats = useMemo(() => data && analyzeFieldDashboard(data, year, month, filters, today), [data, year, month, filters, today]);
  const previous = useMemo(() => prior && analyzeFieldDashboard(prior, year - 1, month, filters, today), [prior, year, month, filters, today]);
  const options = useMemo(() => fieldOptions(data, prior), [data, prior]);
  const onFilter = (field, value) => {
    setFilters(current => ({ ...current, [field]: value }));
    dashboard.current.scrollTop = 0;
  };
  const changeYear = value => { setYear(value); setMonth(0); };
  const activeFilters = Object.entries(filters).filter(([, value]) => value);
  const m = stats?.measures;
  const p = previous?.measures;
  const loading = !data && !report.error;
  return <div ref={dashboard} className="analysis-dashboard field-analysis" aria-busy={loading}>
    <div className="pagehead dashboard-pagehead">
      <h1>TNV Trackers Dashboard</h1>
      <div className="dashboard-refresh">
        {report.updated && <small>Data refreshed {timestamp.format(report.updated)} IST</small>}
        <button className="plain" aria-label="Refresh dashboard" title="Refresh dashboard" onClick={report.refresh} disabled={loading}>
          <RefreshCw aria-hidden="true"/><span>Refresh</span>
        </button>
      </div>
    </div>
    <section className="panel dashboard-filters field-filters" aria-label="Field dashboard filters">
      <div className="dashboard-filter-fields field-common-filters"><label>Reporting year<span className="field-year"><button aria-label="Previous year" disabled={year <= 1900} onClick={() => changeYear(year - 1)}><ChevronLeft size={16}/></button><strong>{year}</strong><button aria-label="Next year" disabled={year >= 9999} onClick={() => changeYear(year + 1)}><ChevronRight size={16}/></button></span></label>
        <label>Reporting month<select value={month} onChange={event => setMonth(Number(event.target.value))}><option value={0}>Full year</option>{months.map((name, index) => <option key={name} value={index+1}>{name}</option>)}</select></label>
        <button className="plain field-filter-toggle" aria-expanded={showFilters} aria-controls="field-filter-options"
          onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal/>Filters{activeFilters.length > 0 && ' (' + activeFilters.length + ')'}</button>
        {(activeFilters.length > 0 || month !== 0) && <button className="field-reset" onClick={() => { setFilters(emptyFilters); setMonth(0); }}>Reset</button>}
      </div>
      <div id="field-filter-options" hidden={!showFilters}>
        <div className="dashboard-filter-fields" role="group" aria-label="All activities">
          <strong>All activities</strong>
          {['asm', 'zone', 'city'].map((field, index) => <Filter key={field} label={['ASM', 'Zone', 'City'][index]} field={field} filters={filters} onFilter={onFilter} options={options[field]}/>)}
        </div>
        <div className="dashboard-filter-fields" role="group" aria-label="Store visibility">
          <strong>Store visibility</strong>
          {['brand', 'channel', 'displayType', 'store'].map((field, index) => <Filter key={field} label={['Brand', 'Channel', 'Type', 'Store'][index]} field={field} filters={filters} onFilter={onFilter} options={options[field]}/>)}
        </div>
      </div>
      {!showFilters && activeFilters.length > 0 && <div className="field-chips">{activeFilters.map(([field, value]) =>
        <button key={field} onClick={() => onFilter(field, '')} aria-label={'Clear ' + field}>
          {options[field].find(([id]) => id === value)?.[1] ?? value}<X size={14}/>
        </button>)}</div>}
    </section>
    {report.error && <p className="error" role="alert">Could not load tracker data. {report.error} <button onClick={report.refresh}>Retry</button></p>}
    {loading && <p role="status" className="dashboard-empty">Loading field activity…</p>}
    {stats && <>
      <div className="dashboard-kpis field-kpis">
        <KPI label="Trips" value={m.trips} icon={Route} detail={count(m.dueTrips) + ' ended'} prior={p?.trips} series="travel"/>
        <KPI label="Trip completion" progress={m.tripRate} icon={CheckCircle2} detail={count(m.completedTrips) + ' of ' + count(m.dueTrips) + ' ended trips'} series="travel"/>
        <KPI label="Store displays" value={m.displays} icon={Store} detail={count(m.stores) + ' outlets · ' + count(m.live) + ' live'} prior={p?.displays} series="display"/>
        <KPI label="Display execution" progress={m.displayRate} icon={ClipboardCheck} detail={count(m.executedDisplays) + ' of ' + count(m.startedDisplays) + ' due to start'} series="display"/>
      </div>
      {!m.trips && !m.displays && <Empty>No records match the selected period and filters.</Empty>}
      <div className="field-overview">
        <MonthlyTrend trend={stats.trend} month={month} setMonth={setMonth}/>
        <Exceptions stats={stats}/>
      </div>
      <div className="panel field-coverage">
        <span><MapPin/>Cities <strong>{count(m.cities)}</strong></span>
        <span><UsersRound/>Users with activity <strong>{count(m.people)}</strong></span>
        <span><Camera/>Photo evidence <strong>{rate(m.evidenceRate)}</strong> <small>{count(m.evidence)} of {count(m.executedDisplays)} executed displays</small></span>
      </div>
      <div className="dashboard-grid field-dashboard-grid">
        <div className="field-full">
          <PerformanceTable key={dimension} title="Performance" dimension={dimension} groups={dimension === 'zone' ? stats.zones : stats.asms}
            onFilter={onFilter} setDimension={setDimension}/>
        </div>
        <StatusPanel tracker="travel" rows={stats.travel}/>
        <StatusPanel tracker="visibility" rows={stats.visibility}/>
        <Breakdown rows={stats.visibility} onFilter={onFilter}/>
        <Panel title="City coverage" subtitle="Top cities by total travel and display records. Select a city to filter." className="field-city-panel">{stats.cities.length ? <div className="field-city-ranks">{stats.cities.slice(0, 8).map(group => {
          const total = group.trips + group.displays;
          const max = stats.cities[0].trips + stats.cities[0].displays;
          return <button key={group.id} className="field-city-row" onClick={() => onFilter('city', group.name)}><span>{group.name}</span><span className="field-city-track"><i className="field-series-0" style={{width: `${group.trips / max * 100}%`}}/><i className="field-series-1" style={{width: `${group.displays / max * 100}%`}}/></span><strong>{count(total)}</strong></button>;
        })}<div className="field-trend-legend"><span><i className="field-series-0"/>Trips</span><span><i className="field-series-1"/>Displays</span></div></div> : <Empty>No cities in this selection.</Empty>}</Panel>
      </div>
      {(m.unassignedZone > 0 || m.unassignedChannel > 0) && <p className="field-data-quality"><CircleAlert size={15}/>{count(m.unassignedZone)} activities without a zone · {count(m.unassignedChannel)} displays without a channel</p>}
      <details className="panel dashboard-panel field-definitions"><summary>How metrics are calculated</summary><ul><li>Annual and monthly totals count distinct tracker records that overlap the selected dates. A multi-month record appears in each relevant trend month.</li><li>Travel completion counts completed trips divided by trips whose scheduled end date passed before today and within the report cutoff. Cancelled trips remain in the denominator.</li><li>Display execution counts displays marked Live or Completed divided by displays scheduled to begin by the earlier of today and period end.</li><li>Photo evidence counts executed displays with a saved photo. An open exception is an overdue planned trip, overdue planned display, display marked Not executed, or executed display missing a photo.</li><li>Visibility-only filters change display metrics; travel remains scoped by year, month, ASM, zone and city. Historical status and actual completion dates are unavailable, so charts use current saved status for scheduled periods.</li></ul></details>
    </>}
  </div>;
}
