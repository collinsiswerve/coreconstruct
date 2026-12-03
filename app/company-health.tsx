'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Building2, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, CircleHelp, Clock3, Minus, Plus, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { dateKey, kes } from '../lib/domain';
import { compactKes, fullDate } from '../lib/display';
import { companyHealth, healthPeriod, scheduleLabels, scheduleTone, shiftHealthPeriod, type CompanyHealth, type HealthPeriodKind, type ProjectHealth } from '../lib/company-health';
import type { Actor, SuiteState } from '../lib/suite-types';

type Destination = 'overview' | 'finance' | 'site' | 'reports';
const periodOptions: { value: HealthPeriodKind; label: string }[] = [
  { value: 'all', label: 'All time' }, { value: 'year', label: 'Yearly' }, { value: 'month', label: 'Monthly' }, { value: 'week', label: 'Weekly' },
];
const tone = (value: number | null) => value === null || value === 0 ? 'neutral' : value < 0 ? 'negative' : 'positive';
const money = (value: number | null) => value === null ? '—' : compactKes(value);
const signedMoney = (value: number) => (value > 0 ? '+' : '') + compactKes(value);
const monthName = (date: string) => new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

function initialPeriod(today: string) {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    try { return healthPeriod((params.get('healthPeriod') || 'all') as HealthPeriodKind, params.get('healthDate') || today, today); } catch { /* Invalid links fall back to the current all-time view. */ }
  }
  return healthPeriod('all', today, today);
}

export function CompanyDashboard({ state, actor, sampleWorkspace = false, today = dateKey(), onOpen, onCreate }: {
  state: SuiteState; actor: Actor; sampleWorkspace?: boolean; today?: string;
  onOpen: (id: string, view: Destination) => void; onCreate: () => void;
}) {
  const [period, setPeriod] = useState(() => initialPeriod(today));
  const [samples, setSamples] = useState(sampleWorkspace);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('attention');
  const [error, setError] = useState('');
  const data = useMemo(() => actor.role === 'admin' ? companyHealth(state, actor, period, sampleWorkspace ? 'workspace' : samples) : null, [state, actor, period, samples, sampleWorkspace]);
  useEffect(() => {
    const restore = () => setPeriod(initialPeriod(today));
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [today]);
  if (!data) return null;

  function changePeriod(kind: HealthPeriodKind, anchor = period.anchor) {
    try {
      const next = healthPeriod(kind, anchor, today);
      setPeriod(next); setError('');
      const url = new URL(window.location.href);
      url.searchParams.set('healthPeriod', kind); url.searchParams.set('healthDate', next.anchor);
      window.history.pushState(window.history.state, '', url.pathname + url.search + url.hash);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Check the reporting date.'); }
  }
  const attention = (row: ProjectHealth) => row.finance.profit === null || row.finance.profit < 0 || row.finance.stale
    || ['off-track', 'overdue', 'at-risk', 'update-needed', 'dates-needed'].includes(row.schedule.status);
  const displayed = data.projects.filter(row => (filter === 'all' || filter === 'attention' && attention(row)
    || filter === 'loss' && row.finance.profit !== null && row.finance.profit < 0 || filter === 'on-track' && row.schedule.status === 'on-track')
    && (!query || [row.project.name, row.project.client, row.project.location].join(' ').toLowerCase().includes(query.toLowerCase())))
    .sort((a, b) => sort === 'name' ? a.project.name.localeCompare(b.project.name) : sort === 'progress'
      ? (a.schedule.progress ?? -1) - (b.schedule.progress ?? -1) : sort === 'profit'
        ? (a.finance.profit ?? Number.MAX_SAFE_INTEGER) - (b.finance.profit ?? Number.MAX_SAFE_INTEGER)
        : Number(attention(b)) - Number(attention(a)) || a.project.name.localeCompare(b.project.name));
  const firstYear = Math.max(1900, Math.min(Number(today.slice(0, 4)) - 4, Number(data.firstDate.slice(0, 4)), Number(period.anchor.slice(0, 4))));
  const years = Array.from({ length: Number(today.slice(0, 4)) - firstYear + 1 }, (_, index) => String(Number(today.slice(0, 4)) - index));
  const periodTitle = period.kind === 'all' ? 'All time' : period.kind === 'year' ? period.anchor.slice(0, 4) : period.kind === 'month' ? monthName(period.anchor) : 'Week of ' + fullDate(period.start);
  const dateLabel = period.kind === 'all' ? 'Through ' + fullDate(period.end) : fullDate(period.start) + ' – ' + fullDate(period.end);
  const current = healthPeriod(period.kind, today, today);
  const currentPeriod = current.start === period.start;

  return <section className="company-health" aria-label="Company performance dashboard">
    <div className="company-controls">
      <div className="company-periods" role="group" aria-label="Company reporting period">
        {periodOptions.map(option => <button key={option.value} type="button" aria-pressed={period.kind === option.value} onClick={() => changePeriod(option.value)}>{option.label}</button>)}
      </div>
      {period.kind !== 'all' && <div className="company-date-control">
        <button type="button" className="icon-button" aria-label="Previous reporting period" onClick={() => { const next = shiftHealthPeriod(period, -1, today); changePeriod(next.kind, next.anchor); }}><ChevronLeft size={20} aria-hidden="true" /></button>
        {period.kind === 'year' ? <label><span className="sr-only">Reporting year</span><select value={period.anchor.slice(0, 4)} onChange={event => changePeriod('year', event.target.value + '-01-01')}>{years.map(year => <option key={year}>{year}</option>)}</select></label>
          : <label><span className="sr-only">{period.kind === 'month' ? 'Reporting month' : 'Week containing'}</span><input type={period.kind === 'month' ? 'month' : 'date'} value={period.kind === 'month' ? period.anchor.slice(0, 7) : period.anchor} max={period.kind === 'month' ? today.slice(0, 7) : today} onChange={event => { if (event.target.value) changePeriod(period.kind, event.target.value + (period.kind === 'month' ? '-01' : '')); }} /></label>}
        <button type="button" className="icon-button" disabled={currentPeriod} aria-label="Next reporting period" onClick={() => { const next = shiftHealthPeriod(period, 1, today); changePeriod(next.kind, next.anchor); }}><ChevronRight size={20} aria-hidden="true" /></button>
        {!currentPeriod && <button type="button" className="text-button" onClick={() => changePeriod(period.kind, today)}>Current period</button>}
      </div>}
    </div>
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="company-scope"><div><strong>{periodTitle}</strong><span>{dateLabel} · Africa/Nairobi</span></div>
      {sampleWorkspace ? <span className="company-pill" data-tone="warning">Fictional sample projects</span> : <div className="company-data-scope" role="group" aria-label="Project data source">
        <button type="button" aria-pressed={!samples} onClick={() => { setSamples(false); setFilter('all'); }}>Live projects</button>
        {data.excludedSamples > 0 && <button type="button" aria-pressed={samples} onClick={() => { setSamples(true); setFilter('all'); }}>Sample projects</button>}
      </div>}
    </div>
    {samples && !sampleWorkspace && <p className="company-sample-notice"><AlertCircle size={18} aria-hidden="true" />Fictional sample data. These figures are separate from your firm’s live results.</p>}

    <div className="company-hero-grid">
      <ProfitSummary data={data} />
      <DeliverySummary data={data} />
    </div>
    <div className="company-money-grid" aria-label="Financial movements in the selected period">
      <MoneyCard label="Client receipts" value={data.cash.received} note="Confirmed money received" symbol="received" />
      <MoneyCard label="Payments out" value={data.cash.paid} note="Payments and worker advances" symbol="paid" />
      <MoneyCard label="Approved site costs" value={data.costs} note="Incurred costs, including unpaid items" symbol="cost" />
    </div>
    <div className="company-cash-position"><Wallet size={19} aria-hidden="true" /><div><strong>{period.kind === 'all' ? 'Tracked project cash' : 'Net cash movement'}</strong><span>Receipts less payments out · separate from profit</span></div>
      <strong data-tone={tone(data.cash.net)}>{signedMoney(data.cash.net)}</strong></div>

    {data.projects.length > 0 ? <>
      <div className="company-insight-grid"><CashChart data={data} /><ScheduleSummary data={data} onAttention={() => { setFilter('attention'); document.getElementById('company-projects')?.scrollIntoView({ block: 'start', behavior: 'instant' }); }} /></div>
      <section className="company-projects" id="company-projects" aria-labelledby="company-project-heading">
        <div className="company-section-heading"><div><p className="company-eyebrow">THE WHOLE FIRM</p><h2 id="company-project-heading">Every project, in view</h2><p>Progress and schedule at {fullDate(period.end)}. Profit follows the selected period.</p></div>
          <div className="company-project-heading-actions"><span className="company-project-count">{data.projects.length} project{data.projects.length === 1 ? '' : 's'}</span>{!sampleWorkspace && <button type="button" className="btn" onClick={onCreate}><Plus size={16} aria-hidden="true" />Create project</button>}</div></div>
        <div className="company-project-filters" role="group" aria-label="Filter company projects">{[['all', 'All projects'], ['attention', 'Needs attention'], ['loss', 'Loss-making'], ['on-track', 'On track']].map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div>
        <div className="company-project-search"><label><span className="sr-only">Search company projects</span><input type="search" placeholder="Search projects or clients" value={query} onChange={event => setQuery(event.target.value)} /></label>
          <label><span className="sr-only">Sort company projects</span><select value={sort} onChange={event => setSort(event.target.value)}><option value="attention">Needs attention first</option><option value="name">Project name</option><option value="progress">Least progress first</option><option value="profit">Lowest profit first</option></select></label></div>
        <p className="company-result-count" role="status">Showing {displayed.length} of {data.projects.length} projects</p>
        <div className="company-project-list">{displayed.map(row => <ProjectRow key={row.project.id} row={row} onOpen={onOpen} />)}</div>
        {!displayed.length && <div className="company-empty"><CheckCircle2 size={28} aria-hidden="true" /><h3>No projects match these filters</h3><button type="button" className="btn" onClick={() => { setFilter('all'); setQuery(''); }}>Show all projects</button></div>}
      </section>
    </> : <div className="company-empty company-first-project"><Building2 size={32} aria-hidden="true" /><h2>{samples ? 'No sample projects in this period' : 'Your company view starts here'}</h2>
      <p>{samples ? 'Choose another period or return to live projects.' : 'Add your first project, its programme and a finance review. This dashboard brings every project’s results together.'}</p>
      {!samples && <button type="button" className="btn primary" onClick={onCreate}><Plus size={18} aria-hidden="true" />Create project</button>}</div>}
    <details className="company-method"><summary><CircleHelp size={18} aria-hidden="true" />How these figures are calculated</summary>
      <dl><div><dt>Profit and loss</dt><dd>Earned revenue less approved costs, additional staff costs and allocated overhead in dated finance reviews. All time uses each project’s latest review up to the cutoff. Period profit uses the change from a review dated immediately before the period to a review inside it; a project beginning in the period starts from zero. A completed, unchanged project contributes zero to a later period. Missing reviews remain unreported.</dd></div>
        <div><dt>Coverage</dt><dd>A subtotal includes only projects with enough review history. Each project shows its review date. Costs recorded after a review require another review. Unrecorded costs, tax and firm overhead that has not been allocated are outside this operational result.</dd></div>
        <div><dt>Cash and costs</dt><dd>Voided receipts and reversed payments or advances are excluded. Advances count as cash out, then approved gross wages count as cost once. Payroll costs use the work-week start; expenses use their work date. Opening balances appear only in all-time totals and are excluded from the dated chart and period movements. Historical figures reflect the current corrected ledger.</dd></div>
        <div><dt>Site progress and timelines</dt><dd>Progress uses dated site updates available at the cutoff. The average weights active sites equally. Approved time variations extend the completion target and forecast. A forecast beyond the target is off track; unfinished work past the target is overdue. At risk means reported progress trails a straight-line time guide by more than 10 percentage points. Reports older than 14 days need an update. Without an agreed target, the current forecast is the plan reference. This is a programme signal, not a critical-path analysis.</dd></div></dl>
    </details>
  </section>;
}

function ProfitSummary({ data }: { data: CompanyHealth }) {
  const partial = data.reviewed < data.projects.length;
  const reportable = data.profit !== null && (!partial || data.profit !== 0);
  const stateLabel = !reportable ? 'Review needed' : partial ? 'Partial result' : data.profit! < 0 ? 'Loss' : data.profit! > 0 ? 'Profit' : 'Break-even';
  const Icon = !reportable ? CircleHelp : data.profit! < 0 ? TrendingDown : data.profit! > 0 ? TrendingUp : Minus;
  const margin = data.earned > 0 && data.profit !== null ? (data.profit / data.earned * 100).toLocaleString('en-KE', { maximumFractionDigits: 1 }) + '%' : null;
  return <article className="company-card company-profit" data-tone={tone(data.profit)} aria-label="Company profit and loss">
    <div className="company-card-title"><span>Profit / loss</span><span className="company-pill" data-tone={tone(data.profit)}><Icon size={16} aria-hidden="true" />{stateLabel}</span></div>
    <strong className="company-hero-value" aria-label={!reportable ? 'Profit is not yet reported' : kes(data.profit!)}>{!reportable ? 'Not yet reported' : money(data.profit)}</strong>
    {reportable && <span className="company-exact-value">{kes(data.profit!)}{margin && <> · {margin} margin</>}</span>}
    <p className="company-coverage">{data.projects.length === 0 ? 'No project results yet' : `${partial ? 'Reviewed subtotal' : 'Reviewed result'} · ${data.reviewed} of ${data.projects.length} projects`}</p>
    {reportable && <dl className="company-profit-calculation"><div><dt>Earned revenue</dt><dd>{money(data.earned)}</dd></div><span aria-hidden="true">−</span><div><dt>Reviewed costs</dt><dd>{money(data.reviewedCosts)}</dd></div></dl>}
    <p className="company-card-footnote">{data.reviewDates.length > 0 ? 'Reviews through ' + (data.reviewDates[0] === data.reviewDates.at(-1) ? fullDate(data.reviewDates[0]) : fullDate(data.reviewDates[0]) + ' – ' + fullDate(data.reviewDates.at(-1)!)) : data.profit === 0 && data.reviewed > 0 ? 'Completed projects with no new costs or billing in this period.' : 'Record earned revenue and costs in Project finance.'}</p>
    {(partial || data.projects.some(row => row.finance.stale)) && data.projects.length > 0 && <p className="company-review-cue"><AlertCircle size={16} aria-hidden="true" />{partial ? 'Some projects need finance reviews before the full result is known.' : 'New costs or commitments need a refreshed finance review.'}</p>}
  </article>;
}

function DeliverySummary({ data }: { data: CompanyHealth }) {
  return <article className="company-card company-delivery" aria-label="Company delivery progress"><div className="company-card-title"><span>Delivery pulse</span><Building2 size={20} aria-hidden="true" /></div>
    <div className="company-delivery-main"><div className="company-progress-ring" style={{ '--completion': data.averageProgress || 0 } as React.CSSProperties} aria-hidden="true"><strong>{data.averageProgress === null ? '—' : data.averageProgress + '%'}</strong></div>
      <div><strong className="company-active-count">{data.active}<span>active site{data.active === 1 ? '' : 's'}</span></strong><p>{data.completed} complete · {data.projects.length} total</p></div></div>
    <p className="company-card-footnote">{data.active ? `${data.averageProgress === null ? 'Progress not yet reported' : data.averageProgress + '% average reported progress'} · ${data.knownProgress} of ${data.active} active sites` : data.completed ? 'All recorded projects are complete.' : 'Add a site to see delivery progress.'}</p>
    <div className="company-delivery-states"><span data-tone="positive"><CheckCircle2 size={17} aria-hidden="true" />{data.onTrack} on track</span><span data-tone={data.offTrack ? 'negative' : 'neutral'}><Clock3 size={17} aria-hidden="true" />{data.offTrack} off track / overdue</span></div>
  </article>;
}

function MoneyCard({ label, value, note, symbol }: { label: string; value: number; note: string; symbol: string }) {
  return <article className="company-card company-money-card"><span className="company-money-label"><i className={'company-money-symbol ' + symbol} aria-hidden="true" />{label}</span><strong aria-label={kes(value)}>{money(value)}</strong><span>{note}</span></article>;
}

function CashChart({ data }: { data: CompanyHealth }) {
  const [selection, setSelection] = useState('');
  const point = data.chart.find(item => item.start === selection) || data.chart.at(-1)!;
  const max = Math.max(1, ...data.chart.flatMap(item => [item.received, item.paid]));
  return <section className="company-card company-chart" aria-labelledby="company-cash-heading"><div className="company-section-heading"><div><h2 id="company-cash-heading">Cash in. Cash out.</h2><p>Confirmed movements in the selected period</p></div></div>
    <div className="company-chart-legend"><span><i className="received" aria-hidden="true" />Client receipts</span><span><i className="paid" aria-hidden="true" />Payments out</span></div>
    <div className="company-chart-scale"><span>{max === 1 ? 'No cash movements recorded' : 'KSh · scale ' + money(max)}</span><span>0 baseline</span></div>
    <div className="company-chart-scroll"><div className="company-chart-bars" role="group" aria-label="Select a period to inspect cash movements" style={{ gridTemplateColumns: `repeat(${data.chart.length}, minmax(44px, 1fr))` }}>
      {data.chart.map(bucket => <button type="button" className="company-chart-column" key={bucket.start} aria-pressed={bucket.start === point.start} aria-label={`${fullDate(bucket.start)} to ${fullDate(bucket.end)}. Client receipts ${kes(bucket.received)}. Payments out ${kes(bucket.paid)}.`} onClick={() => setSelection(bucket.start)}>
        <span className="company-bar-track"><i className="received" style={{ height: Math.max(bucket.received ? 2 : 0, bucket.received / max * 100) + '%' }} /><i className="paid" style={{ height: Math.max(bucket.paid ? 2 : 0, bucket.paid / max * 100) + '%' }} /></span><span>{bucket.label}</span>
      </button>)}
    </div></div>
    <div className="company-chart-detail" role="status"><span>{fullDate(point.start)} – {fullDate(point.end)}</span><dl><div><dt>In</dt><dd>{money(point.received)}</dd></div><div><dt>Out</dt><dd>{money(point.paid)}</dd></div><div><dt>Net</dt><dd data-tone={tone(point.received - point.paid)}>{signedMoney(point.received - point.paid)}</dd></div></dl></div>
    <details className="company-chart-table"><summary>View exact chart data</summary><div className="table-scroll"><table><caption className="sr-only">Cash movements, excluding opening balances</caption><thead><tr><th scope="col">Period</th><th scope="col">Receipts</th><th scope="col">Payments out</th><th scope="col">Net</th></tr></thead><tbody>{data.chart.map(bucket => <tr key={bucket.start}><th scope="row">{fullDate(bucket.start)} – {fullDate(bucket.end)}</th><td>{kes(bucket.received)}</td><td>{kes(bucket.paid)}</td><td>{kes(bucket.received - bucket.paid)}</td></tr>)}</tbody></table></div></details>
  </section>;
}

function ScheduleSummary({ data, onAttention }: { data: CompanyHealth; onAttention: () => void }) {
  const states = [
    { label: 'On track', count: data.onTrack, tone: 'positive' }, { label: 'At risk / update needed', count: data.atRisk, tone: 'warning' },
    { label: 'Off track / overdue', count: data.offTrack, tone: 'negative' }, { label: 'Dates needed', count: data.missingDates, tone: 'neutral' },
    { label: 'Not started', count: data.projects.filter(row => row.schedule.status === 'not-started').length, tone: 'neutral' },
  ];
  return <section className="company-card company-schedule" aria-labelledby="company-schedule-heading"><div className="company-section-heading"><div><h2 id="company-schedule-heading">Are we on track?</h2><p>Active sites · {fullDate(data.period.end)}</p></div></div>
    <div className="company-schedule-track" aria-hidden="true">{states.filter(item => item.count > 0).map(item => <span key={item.label} data-tone={item.tone} style={{ flex: item.count }} />)}</div>
    <dl className="company-schedule-list">{states.map(item => <div key={item.label}><dt><i data-tone={item.tone} aria-hidden="true" />{item.label}</dt><dd>{item.count}</dd></div>)}</dl>
    <button type="button" className="company-attention-button" onClick={onAttention}><AlertCircle size={20} aria-hidden="true" /><span><strong>{data.attention} project{data.attention === 1 ? '' : 's'} need{data.attention === 1 ? 's' : ''} attention</strong><small>Review losses, programme risks and missing updates</small></span><ChevronRight size={18} aria-hidden="true" /></button>
  </section>;
}

function ProjectRow({ row, onOpen }: { row: ProjectHealth; onOpen: (id: string, view: Destination) => void }) {
  const { project, schedule, finance } = row;
  return <article className="company-project-row"><div className="company-project-identity"><span className="company-project-monogram" aria-hidden="true">{project.name.trim().slice(0, 1).toUpperCase()}</span><div><button type="button" onClick={() => onOpen(project.id, 'overview')}>{project.name}</button><p>{project.client || project.location || 'Project details pending'}</p></div></div>
    <div className="company-project-profit"><span>Profit / loss</span><strong data-tone={tone(finance.profit)}>{finance.profit === null ? 'Review needed' : money(finance.profit)}</strong><small>{finance.needsOpening ? 'Opening review needed: ' + fullDate(finance.openingDate) : finance.reviewDate ? 'Reviewed ' + fullDate(finance.reviewDate) : 'No finance review'}</small>{finance.stale && <small data-tone="warning">Review changed costs</small>}</div>
    <div className="company-project-progress"><div><span>Site progress</span><strong>{schedule.progress === null ? 'Unreported' : schedule.progress + '%'}</strong></div><div className="company-site-track" role="progressbar" aria-label={project.name + ' reported progress'} aria-valuemin={0} aria-valuemax={100} {...(schedule.progress !== null ? { 'aria-valuenow': schedule.progress } : { 'aria-valuetext': 'Not reported' })}>
      <span style={{ width: (schedule.progress || 0) + '%' }} />{schedule.expectedProgress !== null && <i style={{ left: schedule.expectedProgress + '%' }} aria-hidden="true" />}</div><small>{schedule.reportedAt ? 'Updated ' + fullDate(schedule.reportedAt) : 'Dated site update needed'}</small></div>
    <div className="company-project-timing"><span className="company-pill" data-tone={scheduleTone(schedule.status)}>{['off-track', 'overdue', 'at-risk'].includes(schedule.status) ? <AlertCircle size={15} aria-hidden="true" /> : schedule.status === 'complete' ? <CheckCircle2 size={15} aria-hidden="true" /> : <CalendarDays size={15} aria-hidden="true" />}{scheduleLabels[schedule.status]}</span>
      <small>{schedule.daysLate ? `${schedule.daysLate} days ${schedule.status === 'overdue' ? 'overdue' : 'forecast late'}` : schedule.expectedProgress !== null && schedule.progress !== 100 ? schedule.expectedProgress + '% elapsed-time guide' : schedule.status === 'complete' ? 'Reported complete' : 'Set the project programme'}</small><small>{schedule.target ? 'Target ' + fullDate(schedule.target) : 'Completion target needed'}</small>{schedule.target && !schedule.agreedBaseline && <small>Current plan reference</small>}</div>
    <div className="company-project-actions"><button type="button" className="btn small" onClick={() => onOpen(project.id, 'finance')} aria-label={'Open finance for ' + project.name}>Finance</button><button type="button" className="btn small" onClick={() => onOpen(project.id, 'site')} aria-label={'Open programme for ' + project.name}>Programme</button></div>
  </article>;
}
