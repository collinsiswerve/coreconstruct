import { addDays, monday, validDate, type State } from './domain';
import { enabled } from './suite';
import type { Role, SuiteState } from './suite-types';

export type DashboardRange = { start: string; end: string };

export function workspaceHomeView(role: string, requested?: string | null) {
  return requested || (role === 'admin' ? 'company' : 'overview');
}

export function dashboardRange(start: string, end: string): DashboardRange {
  validDate(start);
  validDate(end);
  if (start > end) throw new Error('The end date must be on or after the start date.');
  if (end > addDays(start, 365)) throw new Error('Choose a range of up to one year.');
  return { start, end };
}

// Payroll is incurred in its work week; advances and payments are cash movements.
// Opening costs have no weekly breakdown and stay in the project-to-date totals.
export function weeklyApprovedCosts(state: State, projectId: string, range: DashboardRange) {
  dashboardRange(range.start, range.end);
  const points: { start: string; end: string; value: number }[] = [];
  for (let week = monday(range.start); week <= range.end; week = addDays(week, 7)) {
    const start = week < range.start ? range.start : week;
    const end = addDays(week, 6) > range.end ? range.end : addDays(week, 6);
    const expenses = state.expenses.filter(item => item.projectId === projectId && item.status === 'approved'
      && !item.opening && item.date >= start && item.date <= end).reduce((sum, item) => sum + item.amountCents, 0);
    const wages = state.wagebills.filter(item => item.projectId === projectId && item.status === 'approved'
      && item.weekStart >= start && item.weekStart <= end).reduce((sum, item) => sum + item.grossCents, 0);
    points.push({ start, end, value: expenses + wages });
  }
  return points;
}

export function fieldEntryAllowed(state: SuiteState, projectId: string, role: Role, kind: string) {
  if (!['admin', 'pm', 'foreman', 'architect'].includes(role)) return false;
  if (kind === 'rfi' || kind === 'action-create') return true;
  if (kind === 'site-photo') return enabled(state, projectId, 'portal');
  if (kind === 'expense') return role !== 'architect';
  if (['attendance', 'worker', 'advance'].includes(kind)) {
    return enabled(state, projectId, 'wages') && role !== 'architect'
      && (kind !== 'advance' || role === 'admin' || role === 'pm');
  }
  return false;
}

// This controls preview navigation only. Server permissions still govern every request.
export function previewViewForRole(role: string, requested = 'overview') {
  const field = ['overview', 'field-log', 'rfis', 'tasks', 'site', 'design'];
  const operational = [...field, 'attendance', 'wagebills', 'expenses', 'materials', 'reports', 'people'];
  if (role === 'admin') return requested;
  const allowed = role === 'pm' ? [...operational, 'finance', 'boq', 'variations', 'client-portal', 'portfolio', 'pilot']
    : role === 'foreman' ? operational : role === 'architect' ? field : ['overview', 'finance'];
  return allowed.includes(requested) ? requested : ['finance', 'accounts'].includes(role) ? 'finance' : 'overview';
}
