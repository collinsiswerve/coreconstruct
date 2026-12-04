import { addDays, dateKey, monday, validDate, type Project } from './domain';
import { forecastNeedsReview, reviewFigures, type FinanceReview } from './project-finance';
import { detailDefaults } from './suite';
import type { Actor, ProjectDetails, SuiteState } from './suite-types';

export type HealthPeriodKind = 'all' | 'year' | 'month' | 'week';
export type HealthPeriod = { kind: HealthPeriodKind; anchor: string; start: string; end: string };
export type ScheduleStatus = 'on-track' | 'at-risk' | 'off-track' | 'overdue' | 'update-needed' | 'dates-needed' | 'complete' | 'not-started';
export const scheduleLabels: Record<ScheduleStatus, string> = {
  'on-track': 'On track', 'at-risk': 'At risk', 'off-track': 'Off track', overdue: 'Overdue',
  'update-needed': 'Update needed', 'dates-needed': 'Dates needed', complete: 'Complete', 'not-started': 'Not started',
};
export const scheduleTone = (status: ScheduleStatus) => ['off-track', 'overdue'].includes(status) ? 'negative'
  : ['at-risk', 'update-needed'].includes(status) ? 'warning' : ['on-track', 'complete'].includes(status) ? 'positive' : 'neutral';
const dayCount = (start: string, end: string) => Math.round((Date.parse(end + 'T12:00:00Z') - Date.parse(start + 'T12:00:00Z')) / 86400000);
const dated = (value?: string) => {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return '';
  if (value.length === 10) return value;
  const instant = new Date(value);
  return Number.isFinite(instant.getTime()) ? dateKey(instant) : '';
};
const inRange = (date: string, period: Pick<HealthPeriod, 'start' | 'end'>) => !!date && date >= period.start && date <= period.end;
const monthEnd = (anchor: string) => new Date(Date.UTC(Number(anchor.slice(0, 4)), Number(anchor.slice(5, 7)), 0, 12)).toISOString().slice(0, 10);

export function healthPeriod(kind: HealthPeriodKind, anchor: string, today = dateKey()): HealthPeriod {
  validDate(anchor); validDate(today);
  if (!['all', 'year', 'month', 'week'].includes(kind)) throw new Error('Choose a reporting period.');
  if (anchor > today) throw new Error('Choose a date up to today.');
  const start = kind === 'year' ? anchor.slice(0, 4) + '-01-01' : kind === 'month' ? anchor.slice(0, 7) + '-01' : kind === 'week' ? monday(anchor) : '0001-01-01';
  const end = kind === 'year' ? anchor.slice(0, 4) + '-12-31' : kind === 'month' ? monthEnd(anchor) : kind === 'week' ? addDays(start, 6) : today;
  return { kind, anchor, start, end: end > today ? today : end };
}

export function shiftHealthPeriod(period: HealthPeriod, direction: -1 | 1, today = dateKey()) {
  const day = new Date(period.anchor + 'T12:00:00Z');
  if (period.kind === 'year') { day.setUTCDate(1); day.setUTCMonth(0); day.setUTCFullYear(day.getUTCFullYear() + direction); }
  else if (period.kind === 'month') { day.setUTCDate(1); day.setUTCMonth(day.getUTCMonth() + direction); }
  else day.setUTCDate(day.getUTCDate() + direction * 7);
  const anchor = day.toISOString().slice(0, 10);
  return healthPeriod(period.kind, anchor > today ? today : anchor, today);
}

// A review is cumulative. Earlier versions already live in the immutable decision history.
// Using these snapshots avoids treating the latest lifetime profit as this month's profit.
export function financeReviewHistory(state: SuiteState, projectId: string) {
  const candidates: FinanceReview[] = state.audit.filter(event => event.projectId === projectId && event.action === 'finance.review.save')
    .flatMap(event => event.before && typeof event.before === 'object' && 'earnedRevenueCents' in event.before ? [event.before as FinanceReview] : []);
  const latest = state.suite.finance.reviews[projectId];
  if (latest) candidates.push(latest);
  const byDate = new Map<string, FinanceReview>();
  for (const review of candidates) {
    const previous = byDate.get(review.asOf);
    if (!previous || review.revision > previous.revision) byDate.set(review.asOf, review);
  }
  return [...byDate.values()].sort((a, b) => a.asOf.localeCompare(b.asOf));
}

function firstProjectDate(state: SuiteState, project: Project) {
  const dates = [dated(project.createdAt), state.suite.projectDetails[project.id]?.startDate, project.opening?.asOf,
    ...state.reports.filter(row => row.projectId === project.id).map(row => row.weekStart),
    ...state.expenses.filter(row => row.projectId === project.id).map(row => row.date),
    ...state.wagebills.filter(row => row.projectId === project.id).map(row => row.weekStart),
    ...state.suite.receipts.filter(row => row.projectId === project.id).map(row => row.date),
    ...financeReviewHistory(state, project.id).map(row => row.asOf),
  ].filter((date): date is string => !!date);
  return dates.sort()[0] || dateKey();
}

function detailsAt(state: SuiteState, projectId: string, asOf: string): ProjectDetails {
  let details = state.suite.projectDetails[projectId] || detailDefaults();
  const changes = state.audit.filter(event => event.projectId === projectId && (event.action === 'project.configure' || event.action === 'project.details.update' || event.action === 'project.update') && dated(event.at) > asOf)
    .sort((a, b) => b.at.localeCompare(a.at));
  for (const change of changes) if (change.before && typeof change.before === 'object') {
    if (change.action === 'project.configure' || change.action === 'project.details.update') details = change.before as ProjectDetails;
    else if ('intakeDetails' in change.before) details = change.before.intakeDetails as ProjectDetails;
  }
  return details;
}

export function projectProgressAt(state: SuiteState, project: Project, asOf: string) {
  const reports = state.reports.filter(row => row.projectId === project.id && dated(row.updatedAt) <= asOf)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const changes = state.audit.filter(row => row.projectId === project.id && row.action === 'project.update').sort((a, b) => a.at.localeCompare(b.at));
  const allReports = state.reports.filter(row => row.projectId === project.id);
  const currentAt = [dated(project.createdAt), ...changes.map(row => dated(row.at)), ...allReports.map(row => dated(row.updatedAt))].sort().at(-1) || '';
  let progress: number | null = null, stage = '', reportedAt = '';
  if (currentAt && currentAt <= asOf) { progress = project.progress; stage = project.stage; reportedAt = currentAt; }
  const future = changes.find(row => dated(row.at) > asOf);
  if (future?.before && typeof future.before === 'object' && 'progress' in future.before) {
    const before = future.before as Project;
    const prior = changes.filter(row => dated(row.at) <= asOf).at(-1);
    const beforeAt = dated(prior?.at || project.createdAt);
    if (beforeAt && beforeAt <= asOf) { progress = before.progress; stage = before.stage; reportedAt = beforeAt; }
  }
  if (reports[0] && dated(reports[0].updatedAt) >= reportedAt) {
    progress = reports[0].progress; stage = reports[0].stage; reportedAt = dated(reports[0].updatedAt);
  }
  return { progress: progress === null ? null : Math.max(0, Math.min(100, progress)), stage, reportedAt };
}

export function projectSchedule(state: SuiteState, project: Project, asOf: string) {
  const details = detailsAt(state, project.id, asOf);
  const snapshot = projectProgressAt(state, project, asOf);
  const extension = state.suite.variations.filter(row => row.projectId === project.id && row.status === 'accepted' && row.affectsCompletion
    && dated(row.decisionAt || row.createdAt) <= asOf).reduce((sum, row) => sum + row.days, 0);
  const baseTarget = details.plannedCompletion || details.estimatedCompletion;
  const target = baseTarget ? addDays(baseTarget, extension) : '';
  const forecast = details.estimatedCompletion ? addDays(details.estimatedCompletion, extension) : '';
  const expectedProgress = details.startDate && target && target > details.startDate
    ? Math.round(Math.max(0, Math.min(100, dayCount(details.startDate, asOf) / dayCount(details.startDate, target) * 100))) : null;
  let status: ScheduleStatus = 'dates-needed', daysLate = 0;
  if (snapshot.progress === 100) status = 'complete';
  else if (target && asOf > target) { status = 'overdue'; daysLate = dayCount(target, asOf); }
  else if (details.startDate && details.startDate > asOf) status = 'not-started';
  else if (!target || !details.startDate || target <= details.startDate) status = 'dates-needed';
  else if (forecast && forecast > target) { status = 'off-track'; daysLate = dayCount(target, forecast); }
  else if (snapshot.progress === null || !snapshot.reportedAt || dayCount(snapshot.reportedAt, asOf) > 14) status = 'update-needed';
  else if (expectedProgress !== null && expectedProgress - snapshot.progress > 10) status = 'at-risk';
  else status = 'on-track';
  return { ...snapshot, status, target, forecast, expectedProgress, daysLate, agreedBaseline: !!details.plannedCompletion, start: details.startDate };
}

function approvedCosts(state: SuiteState, projectId: string, period: HealthPeriod) {
  const expenses = state.expenses.filter(row => row.projectId === projectId && row.status === 'approved' && !row.opening && inRange(row.date, period))
    .reduce((sum, row) => sum + row.amountCents, 0);
  const wages = state.wagebills.filter(row => row.projectId === projectId && row.status === 'approved' && inRange(row.weekStart, period))
    .reduce((sum, row) => sum + row.grossCents, 0);
  const opening = state.projects.find(row => row.id === projectId)?.opening;
  return expenses + wages + (period.kind === 'all' && opening && opening.asOf <= period.end ? opening.costsIncurredCents : 0);
}

export function projectPeriodProfit(state: SuiteState, project: Project, period: HealthPeriod) {
  const history = financeReviewHistory(state, project.id);
  const closing = history.filter(row => row.asOf <= period.end).at(-1);
  const openingDate = period.kind === 'all' ? '' : addDays(period.start, -1);
  const opening = openingDate ? history.find(row => row.asOf === openingDate) : undefined;
  const zeroBaseline = period.kind === 'all' || firstProjectDate(state, project) >= period.start;
  const closedBefore = period.kind !== 'all' && projectProgressAt(state, project, openingDate).progress === 100;
  const noNewCosts = approvedCosts(state, project.id, { ...period, start: closing ? addDays(closing.asOf, 1) : period.start }) === 0;
  const noNewBilling = !state.suite.milestones.some(row => row.projectId === project.id && row.status === 'certified' && dated(row.certifiedAt) > (closing?.asOf || '') && dated(row.certifiedAt) <= period.end);
  const settled = !!closing && closedBefore && closing.asOf < period.start && noNewCosts && noNewBilling;
  const covered = !!closing && (period.kind === 'all' || closing.asOf >= period.start) && (!!opening || zeroBaseline);
  const figures = closing ? reviewFigures(closing) : null;
  const before = opening ? reviewFigures(opening) : null;
  const contract = project.contractCents + state.suite.variations.filter(row => row.projectId === project.id && row.status === 'accepted')
    .reduce((sum, row) => sum + row.clientDeltaCents, 0);
  const stale = !!closing && period.end === dateKey() && forecastNeedsReview(state, project, closing, contract);
  return {
    profit: settled ? 0 : covered && figures ? figures.profitToDate - (before?.profitToDate || 0) : null,
    earned: settled ? 0 : covered && closing ? closing.earnedRevenueCents - (opening?.earnedRevenueCents || 0) : 0,
    reviewedCosts: settled ? 0 : covered && figures ? figures.costToDate - (before?.costToDate || 0) : 0,
    reviewDate: closing?.asOf || '', openingDate, needsOpening: !!closing && !zeroBaseline && !opening && !settled,
    stale, forecastProfit: figures?.forecastProfit ?? null,
  };
}

function projectCash(state: SuiteState, project: Project, period: HealthPeriod) {
  const opening = project.opening ?? project.openingCash;
  const received = state.suite.receipts.filter(row => row.projectId === project.id && !row.voidedAt && inRange(row.date, period))
    .reduce((sum, row) => sum + row.amountCents, 0) + (period.kind === 'all' && project.opening && project.opening.asOf <= period.end ? opening?.clientReceivedCents || 0 : 0);
  const paid = [...state.payments, ...state.advances].filter(row => row.projectId === project.id && !row.reversedAt && inRange(row.date, period))
    .reduce((sum, row) => sum + row.amountCents, 0) + (period.kind === 'all' && project.opening && project.opening.asOf <= period.end ? opening?.costsPaidCents || 0 : 0);
  return { received, paid, net: received - paid };
}

export function healthChartBuckets(period: HealthPeriod, firstDate: string) {
  const buckets: { start: string; end: string; label: string }[] = [];
  const start = period.kind === 'all' ? firstDate : period.start;
  const years = Number(period.end.slice(0, 4)) - Number(start.slice(0, 4));
  const group = period.kind === 'week' ? 'day' : period.kind === 'month' ? 'week' : period.kind === 'all' && years >= 2 ? 'year' : 'month';
  let cursor = group === 'year' ? start.slice(0, 4) + '-01-01' : group === 'month' ? start.slice(0, 7) + '-01' : group === 'week' ? monday(start) : start;
  while (cursor <= period.end && buckets.length < 200) {
    const next = group === 'year' ? String(Number(cursor.slice(0, 4)) + 1).padStart(4, '0') + '-01-01' : group === 'month' ? addDays(monthEnd(cursor), 1) : addDays(cursor, group === 'week' ? 7 : 1);
    const end = addDays(next, -1);
    const label = group === 'year' ? cursor.slice(0, 4) : new Date(cursor + 'T12:00:00Z').toLocaleDateString('en-GB', group === 'month' ? { month: 'short', ...(period.kind === 'all' ? { year: '2-digit' as const } : {}) } : { day: 'numeric', month: 'short' });
    buckets.push({ start: cursor < start ? start : cursor, end: end > period.end ? period.end : end, label });
    cursor = next;
  }
  return buckets;
}

export function companyHealth(state: SuiteState, actor: Actor, period: HealthPeriod, sample: boolean | 'workspace' = false) {
  if (actor.role !== 'admin') throw new Error('The company dashboard is available to the firm principal.');
  const eligible = state.projects.filter(project => (sample === 'workspace' || !!project.demo === sample) && firstProjectDate(state, project) <= period.end);
  const projects = eligible.map(project => ({ project, schedule: projectSchedule(state, project, period.end),
    finance: projectPeriodProfit(state, project, period), costs: approvedCosts(state, project.id, period), cash: projectCash(state, project, period) }));
  const reviewed = projects.filter(row => row.finance.profit !== null);
  const active = projects.filter(row => row.schedule.progress !== 100);
  const knownProgress = active.filter(row => row.schedule.progress !== null);
  const firstDate = eligible.map(project => firstProjectDate(state, project)).sort()[0] || period.end;
  const cash = projects.reduce((sum, row) => ({ received: sum.received + row.cash.received, paid: sum.paid + row.cash.paid, net: sum.net + row.cash.net }), { received: 0, paid: 0, net: 0 });
  const chart = healthChartBuckets(period, firstDate).map(bucket => {
    const amounts = eligible.reduce((sum, project) => {
      const position = projectCash(state, project, { ...period, ...bucket, kind: 'week' });
      return { received: sum.received + position.received, paid: sum.paid + position.paid };
    }, { received: 0, paid: 0 });
    return { ...bucket, ...amounts };
  });
  return {
    period, projects, cash, chart, firstDate, costs: projects.reduce((sum, row) => sum + row.costs, 0),
    profit: reviewed.length ? reviewed.reduce((sum, row) => sum + row.finance.profit!, 0) : null,
    earned: reviewed.reduce((sum, row) => sum + row.finance.earned, 0), reviewedCosts: reviewed.reduce((sum, row) => sum + row.finance.reviewedCosts, 0),
    reviewed: reviewed.length, reviewDates: [...new Set(reviewed.map(row => row.finance.reviewDate).filter(date => period.kind === 'all' || date >= period.start))].sort(),
    active: active.length, completed: projects.length - active.length,
    averageProgress: knownProgress.length ? Math.round(knownProgress.reduce((sum, row) => sum + row.schedule.progress!, 0) / knownProgress.length) : null,
    knownProgress: knownProgress.length,
    onTrack: active.filter(row => row.schedule.status === 'on-track').length,
    atRisk: active.filter(row => ['at-risk', 'update-needed'].includes(row.schedule.status)).length,
    offTrack: active.filter(row => ['off-track', 'overdue'].includes(row.schedule.status)).length,
    missingDates: active.filter(row => row.schedule.status === 'dates-needed').length,
    attention: projects.filter(row => row.finance.profit === null || row.finance.profit < 0 || row.finance.stale
      || ['off-track', 'overdue', 'at-risk', 'update-needed', 'dates-needed'].includes(row.schedule.status)).length,
    excludedSamples: state.projects.filter(project => project.demo).length,
    openingBalances: period.kind === 'all' && eligible.some(project => project.opening),
  };
}

export type CompanyHealth = ReturnType<typeof companyHealth>;
export type ProjectHealth = CompanyHealth['projects'][number];
