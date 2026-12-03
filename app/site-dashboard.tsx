'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, ChevronRight, Clock3, HardHat, Wallet } from 'lucide-react';
import { addDays, dateKey, displayDate, kes, totals, type Project, type State } from '../lib/domain';
import { compactKes, fullDate } from '../lib/display';
import { weeklyApprovedCosts, type DashboardRange } from '../lib/site-dashboard';
import { enabled } from '../lib/suite';
import { canViewProfit, forecastNeedsReview, reviewFigures } from '../lib/project-finance';
import type { ActionItem, Role, SuiteState } from '../lib/suite-types';

export function ProjectPosition({ state, project, role, openFinance }: {
  state: SuiteState; project: Project; role: Role; openFinance: () => void;
}) {
  const amounts = totals(state, project.id);
  const review = canViewProfit(role) ? state.suite.finance.reviews[project.id] : undefined;
  const figures = review ? reviewFigures(review) : null;
  const stale = review ? forecastNeedsReview(state, project, review,
    project.contractCents + state.suite.variations.filter(v => v.projectId === project.id && v.status === 'accepted')
      .reduce((total, v) => total + v.clientDeltaCents, 0)) : false;
  const latest = state.reports.filter(note => note.projectId === project.id)
    .slice().sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0];
  return <section className="ultra-position" aria-labelledby="position-heading">
    <div className="ultra-section-heading"><h2 id="position-heading">Project position</h2><span>Latest totals · {fullDate(dateKey())}</span></div>
    <div className={'ultra-kpis' + (canViewProfit(role) ? ' has-forecast' : '')}>
      {canViewProfit(role) && <button className="metric ultra-kpi ultra-kpi-hero" onClick={openFinance}>
        <span className="ultra-kpi-label">Forecast at Completion <ChevronRight size={18} aria-hidden="true" /></span>
        <strong aria-label={figures ? kes(figures.forecastCost) : undefined}>{figures ? compactKes(figures.forecastCost) : 'Estimate needed'}</strong>
        <span className="ultra-kpi-note">{review ? `${stale ? 'Review needed' : 'Reviewed final cost'} · ${fullDate(review.asOf)}` : 'Add a dated finance review'}</span>
      </button>}
      {[
        ['Approved Costs', amounts.incurred, 'Project to date'],
        ['Confirmed Payments Out', amounts.cashPaid, 'Payments and worker advances'],
        ['Balance to Pay', amounts.outstanding, 'On approved items'],
      ].map(([label, value, note]) => <button className="metric ultra-kpi" key={label} onClick={openFinance}>
        <span className="ultra-kpi-label">{label}<ChevronRight size={18} aria-hidden="true" /></span>
        <strong aria-label={kes(Number(value))}>{compactKes(Number(value))}</strong>
        <span className="ultra-kpi-note">{note}</span>
      </button>)}
      <ProgressCard project={project} reported={latest?.weekStart} />
    </div>
  </section>;
}

export function ProgressCard({ project, reported }: { project: Project; reported?: string }) {
  const progress = Math.max(0, Math.min(100, project.progress));
  return <article className="metric ultra-kpi ultra-progress" data-complete={progress === 100}>
    <span className="ultra-kpi-label">Site Progress <HardHat size={20} aria-hidden="true" /></span>
    <strong>{progress}%</strong>
    <div className="ultra-progress-track" role="progressbar" aria-label="Reported site progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: progress + '%' }} />
    </div>
    <span className="ultra-kpi-note">{progress === 100 && <CheckCircle2 size={16} aria-hidden="true" />}{project.stage || 'Awaiting site update'}</span>
    {reported && <span className="ultra-kpi-date">Reported {fullDate(reported)}</span>}
  </article>;
}

export function FieldWork({ actions, kind, full = false, openItem, viewAll, add, storageKey, assignedName, assignedEmail }: {
  actions: ActionItem[]; kind: 'rfi' | 'task'; full?: boolean;
  openItem: (item: ActionItem) => void; viewAll?: () => void; add?: () => void;
  storageKey?: string; assignedName?: string; assignedEmail?: string;
}) {
  const [preferences, setPreferences] = useState(() => {
    const defaults = { filter: 'open', query: '', mine: false, sort: 'due' };
    if (typeof window === 'undefined' || !storageKey) return defaults;
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
      return saved && ['open', 'overdue', 'closed', 'all'].includes(saved.filter) && ['due', 'title', 'newest'].includes(saved.sort)
        ? { filter: String(saved.filter), query: typeof saved.query === 'string' ? saved.query : '', mine: saved.mine === true, sort: String(saved.sort) } : defaults;
    } catch { return defaults; }
  });
  const { filter, query, mine, sort } = preferences;
  useEffect(() => { if (storageKey) { try { sessionStorage.setItem(storageKey, JSON.stringify(preferences)); } catch { /* Filtering remains available without storage. */ } } }, [storageKey, preferences]);
  const today = dateKey();
  const records = actions.filter(item => kind === 'rfi' ? item.kind === 'rfi' : item.kind !== 'rfi');
  const open = records.filter(item => item.status === 'open');
  const overdue = open.filter(item => item.dueDate < today);
  const filtered = records.filter(item => (filter === 'all' || (filter === 'overdue'
    ? item.status === 'open' && item.dueDate < today : item.status === filter))
    && (!mine || item.owner.toLowerCase() === assignedEmail?.toLowerCase() || item.owner === assignedName)
    && (!query || [item.title, item.owner, item.id].join(' ').toLowerCase().includes(query.toLowerCase())));
  const sorted = filtered.slice().sort((a, b) => Number(a.status === 'closed') - Number(b.status === 'closed')
    || (sort === 'title' ? a.title.localeCompare(b.title) : sort === 'newest' ? b.createdAt.localeCompare(a.createdAt) : a.dueDate.localeCompare(b.dueDate))
    || a.title.localeCompare(b.title));
  const shown = full ? sorted : sorted.slice(0, 3);
  return <section className={'panel ultra-work-panel' + (full ? ' ultra-work-full' : '')} aria-label={kind === 'rfi' ? 'RFI tracker' : 'Priority tasks'}>
    <div className="panel-heading"><div><h2>{kind === 'rfi' ? 'RFIs' : 'Priority tasks'}</h2>
      <p>{overdue.length > 0 && <span className="ultra-overdue"><AlertCircle size={16} aria-hidden="true" />{overdue.length} overdue</span>}
        {overdue.length > 0 && ' · '}{open.length} open</p></div>
      {viewAll && <button className="text-button" onClick={viewAll}>View all <ArrowRight size={16} aria-hidden="true" /></button>}
      {full && add && <button className="btn primary" onClick={add}>Add {kind === 'rfi' ? 'RFI' : 'task'}</button>}
    </div>
    {full && <div className="ultra-filters" role="group" aria-label="Filter records">{[
      ['open', 'Open'], ['overdue', 'Overdue'], ['closed', 'Completed'], ['all', 'All records'],
    ].map(([value, label]) => <button key={value} aria-pressed={filter === value} onClick={() => {
      setPreferences(current => ({ ...current, filter: value }));
    }}>{label}</button>)}</div>}
    {full && <div className="ultra-list-controls">
      <label className="field"><span>Search {kind === 'rfi' ? 'RFIs' : 'tasks'}</span><input type="search" value={query} onChange={event => setPreferences(current => ({ ...current, query: event.target.value }))} placeholder="Title, reference or person" /></label>
      <label className="field"><span>Sort records</span><select value={sort} onChange={event => setPreferences(current => ({ ...current, sort: event.target.value }))}><option value="due">Due date · earliest first</option><option value="newest">Newest first</option><option value="title">Title</option></select></label>
      {(assignedName || assignedEmail) && <label className="checkbox"><input type="checkbox" checked={mine} onChange={event => setPreferences(current => ({ ...current, mine: event.target.checked }))} /><span>Assigned to me</span></label>}
    </div>}
    <div className="ultra-work-list">{shown.map(item => <button key={item.id} className="ultra-work-row" onClick={() => openItem(item)}>
      <span className={'ultra-work-symbol ' + (item.status === 'closed' ? 'is-complete' : item.dueDate < today ? 'is-overdue' : '')}>
        {item.status === 'closed' ? <CheckCircle2 size={21} aria-hidden="true" /> : item.dueDate < today ? <AlertCircle size={21} aria-hidden="true" /> : <Clock3 size={21} aria-hidden="true" />}
      </span>
      <span><strong>{item.title}</strong><small>{item.owner} · Due {fullDate(item.dueDate)}</small>
        <span className="ultra-row-status">{item.status === 'closed' ? 'Completed' : item.dueDate < today ? `${Math.round((Date.parse(today) - Date.parse(item.dueDate)) / 86400000)} days overdue` : 'Open'} · {item.kind === 'rfi' ? 'RFI' : item.kind === 'snag' ? 'Snag' : item.kind === 'instruction' ? 'Instruction' : 'Task'}</span>
        {full && <small className="ultra-record-reference">Reference: {item.id}</small>}
      </span><ChevronRight size={19} aria-hidden="true" />
    </button>)}</div>
    {!shown.length && <div className="ultra-list-empty"><CheckCircle2 size={24} aria-hidden="true" /><p>{query || mine ? 'No records match these filters' : filter === 'overdue' ? 'No overdue records' : filter === 'closed' ? 'No completed records yet' : filter === 'all' ? 'No records yet' : 'No open ' + (kind === 'rfi' ? 'RFIs' : 'tasks')}</p>
      {add && <button className="text-button" onClick={add}>Add {kind === 'rfi' ? 'RFI' : 'task'}</button>}</div>}
  </section>;
}

export function CostOverview({ state, projectId, week, range }: { state: State; projectId: string; week: string; range?: DashboardRange }) {
  const [selected, setSelected] = useState(5);
  const [showData, setShowData] = useState(false);
  const scope = range || { start: addDays(week, -35), end: addDays(week, 6) };
  const points = weeklyApprovedCosts(state, projectId, scope);
  const active = Math.min(selected, points.length - 1);
  const largest = Math.max(1, ...points.map(point => point.value));
  const total = points.reduce((amount, point) => amount + point.value, 0);
  return <section className="panel ultra-cost-panel" aria-label="Cost overview">
    <div className="panel-heading"><div><h2>Cost overview</h2><p>Approved costs by work week</p></div>
      <button className="text-button" aria-expanded={showData} onClick={() => setShowData(!showData)}>{showData ? 'Hide data' : 'View data'}</button></div>
    <div className="ultra-chart-scale"><span>Scale maximum</span><span>{compactKes(largest)}</span></div>
    <p className="ultra-chart-scope">{fullDate(scope.start)} – {fullDate(scope.end)}. Payroll is dated to the work week. Opening balances are excluded.</p>
    <div className="ultra-chart-scroll"><div className="ultra-cost-bars" style={{ gridTemplateColumns: `repeat(${points.length}, minmax(44px, 1fr))` }} role="group" aria-label="Select a week to inspect its approved costs">
      {points.map((point, index) => <button key={point.start} className="ultra-cost-column" aria-pressed={active === index}
        aria-label={`Week of ${fullDate(point.start)}, ${kes(point.value)}`} onClick={() => setSelected(index)}>
        <span className="ultra-bar-track"><span className="ultra-bar" style={{ height: Math.max(point.value ? 3 : 0, point.value / largest * 100) + '%' }} /></span>
        <span className="ultra-bar-date">{displayDate(point.start)}</span>
      </button>)}
    </div></div>
    <div className="ultra-chart-detail" role="status"><span>{fullDate(points[active].start)} – {fullDate(points[active].end)}</span><strong>{kes(points[active].value)}</strong></div>
    <div className="ultra-chart-total"><Wallet size={17} aria-hidden="true" /><span>Selected period total</span><strong>{kes(total)}</strong></div>
    {showData && <div className="table-scroll"><table><caption className="sr-only">Approved weekly costs</caption><thead><tr><th scope="col">Week starting</th><th scope="col" className="numeric">Approved costs</th></tr></thead>
      <tbody>{points.map(point => <tr key={point.start}><td>{fullDate(point.start)}</td><td className="numeric">{kes(point.value)}</td></tr>)}</tbody></table></div>}
  </section>;
}

export function FieldLog({ state, projectId, week, navigate, fileHref }: {
  state: SuiteState; projectId: string; week: string; navigate: (view: 'attendance' | 'expenses' | 'design' | 'materials' | 'rfis' | 'tasks') => void;
  fileHref: (id: string) => string;
}) {
  const [filter, setFilter] = useState('all');
  const end = addDays(week, 6);
  const entries = [
    ...(enabled(state, projectId, 'wages') ? state.attendance.filter(item => item.projectId === projectId).map(item => ({ id: item.id, date: item.date, kind: 'attendance', title: item.task, detail: `${state.workers.find(worker => worker.id === item.workerId)?.name || 'Site worker'} · ${item.units / 2} working day`, view: 'attendance' as const })) : []),
    ...state.expenses.filter(item => item.projectId === projectId && !item.opening).map(item => ({ id: item.id, date: item.date, kind: 'expenses', title: item.description, detail: `${item.category} · ${item.status}`, view: 'expenses' as const })),
    ...(enabled(state, projectId, 'portal') ? state.suite.media.filter(item => item.projectId === projectId).map(item => ({ id: item.id, date: item.createdAt.slice(0, 10), kind: 'photos', title: item.caption, detail: `${item.stage} · ${item.published ? 'Published' : 'Awaiting office review'}`, fileId: item.fileId, view: 'design' as const })) : []),
    ...(enabled(state, projectId, 'materials') ? state.suite.deliveries.filter(item => item.projectId === projectId).map(item => ({ id: item.id, date: item.createdAt.slice(0, 10), kind: 'deliveries', title: `Delivery ${item.noteReference}`, detail: item.status, view: 'materials' as const })) : []),
    ...state.suite.actions.filter(item => item.projectId === projectId).map(item => ({ id: item.id, date: item.createdAt.slice(0, 10), kind: 'actions', title: item.title, detail: `${item.owner} · ${item.status === 'closed' ? 'Completed' : 'Open'}`, view: item.kind === 'rfi' ? 'rfis' as const : 'tasks' as const })),
  ].filter(item => item.date >= week && item.date <= end && (filter === 'all' || item.kind === filter))
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
  return <section className="panel ultra-field-log" aria-label="Project field log">
    <div className="panel-heading"><div><h2>Field log</h2><p>{fullDate(week)} – {fullDate(end)}</p></div></div>
    <div className="ultra-list-controls"><label className="field"><span>Entry type</span><select value={filter} onChange={event => setFilter(event.target.value)}>
      <option value="all">All entries</option><option value="attendance">Attendance</option><option value="expenses">Site expenses</option><option value="photos">Site photos</option><option value="deliveries">Deliveries</option><option value="actions">RFIs and tasks</option>
    </select></label><p role="status">{entries.length} entries this week</p></div>
    <div className="ultra-work-list">{entries.map(item => {
      const content = <><span className="ultra-work-symbol"><HardHat size={20} aria-hidden="true" /></span><span><strong>{item.title}</strong><small>{fullDate(item.date)} · {item.detail}</small></span><ChevronRight size={19} aria-hidden="true" /></>;
      return 'fileId' in item ? <a key={item.kind + item.id} className="ultra-work-row" href={fileHref(item.fileId)} target="_blank" rel="noopener noreferrer">{content}</a>
        : <button key={item.kind + item.id} className="ultra-work-row" onClick={() => navigate(item.view)}>{content}</button>;
    })}</div>
    {!entries.length && <p className="panel-copy">No {filter === 'all' ? 'site' : filter} entries for this week. Choose another week or use New entry.</p>}
  </section>;
}
