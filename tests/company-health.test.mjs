import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { moduleLoader } from './helpers.mjs';

const load = moduleLoader();
const health = await load('lib/company-health.ts');
const { emptyState } = await load('lib/domain.ts');
const { detailDefaults, executeSuite, normalizeState } = await load('lib/suite.ts');
const { filterState, authorize } = await load('lib/security.ts');
const { previewViewForRole, workspaceHomeView } = await load('lib/site-dashboard.ts');
const { CompanyDashboard } = await load('app/company-health.tsx');
const today = '2026-12-03';
const principal = { id: 'owner', name: 'Principal', role: 'admin', organizationId: 'firm-one', projectRoles: {}, email: 'owner@example.test' };
const project = (id, overrides = {}) => ({ id, name: id, location: 'Nairobi', client: 'Client ' + id, budgetCents: 80_000_000, contractCents: 100_000_000, mode: 'fixed', stage: 'On site', progress: 60, demo: false, createdAt: '2026-01-01T08:00:00Z', ...overrides });
const review = (asOf, earnedRevenueCents, approvedCostsCents, overrides = {}) => ({ asOf, earnedRevenueCents, approvedCostsCents, staffCostCents: 0, overheadCents: 0, forecastRevenueCents: 100_000_000, forecastApprovedCostsCents: approvedCostsCents, commitmentsCents: 0, uncommittedCents: 0, revision: 1, recordedAt: asOf + 'T08:00:00Z', recordedBy: 'owner', ...overrides });
const report = (projectId, progress, updatedAt = '2026-11-30T08:00:00Z') => ({ id: projectId + updatedAt, projectId, progress, stage: progress === 100 ? 'Handed over' : 'On site', weekStart: updatedAt.slice(0, 10), updatedAt, summary: 'Dated inspection', risks: '', nextSteps: '' });

function fixture() {
  const state = normalizeState(emptyState());
  state.projects = [project('North house', { opening: { asOf: '2026-10-31', costsIncurredCents: 8_000_000, clientReceivedCents: 3_000_000, costsPaidCents: 2_000_000 } }),
    project('South house', { createdAt: '2026-11-04T08:00:00Z', progress: 40 }), project('Completed job', { progress: 100, createdAt: '2025-01-01T08:00:00Z' }), project('Sample job', { demo: true })];
  state.suite.projectDetails['North house'] = { ...detailDefaults(), startDate: '2026-11-01', plannedCompletion: '2026-12-31', estimatedCompletion: '2026-12-20' };
  state.suite.projectDetails['South house'] = { ...detailDefaults(), startDate: '2026-11-04', plannedCompletion: '2026-11-25', estimatedCompletion: '2026-12-12' };
  state.reports = [report('North house', 60), report('South house', 40), report('Completed job', 100, '2025-12-31T08:00:00Z')];
  state.suite.finance.reviews['North house'] = review('2026-11-30', 50_000_000, 14_000_000, { staffCostCents: 3_000_000, overheadCents: 2_000_000, revision: 2 });
  state.suite.finance.reviews['South house'] = review('2026-11-30', 10_000_000, 14_000_000, { staffCostCents: 1_000_000 });
  state.suite.finance.reviews['Completed job'] = review('2025-12-31', 50_000_000, 40_000_000);
  state.suite.finance.reviews['Sample job'] = review('2026-11-30', 999_000_000, 0);
  state.audit = [{ id: 'review-one', projectId: 'North house', at: '2026-11-30T08:00:00Z', action: 'finance.review.save', before: review('2026-10-31', 20_000_000, 8_000_000, { staffCostCents: 1_000_000, overheadCents: 1_000_000 }) }];
  state.expenses = [
    { id: 'cost-a', projectId: 'North house', date: '2026-11-03', status: 'approved', amountCents: 2_000_000 },
    { id: 'cost-b', projectId: 'South house', date: '2026-11-30', status: 'approved', amountCents: 3_000_000 },
    { id: 'cost-new', projectId: 'North house', date: '2026-12-01', status: 'approved', amountCents: 9_000_000 },
    { id: 'unapproved', projectId: 'North house', date: '2026-11-03', status: 'submitted', amountCents: 500_000_000 },
    { id: 'opening', projectId: 'North house', date: '2026-10-31', opening: true, status: 'approved', amountCents: 8_000_000 },
  ];
  state.wagebills = [{ id: 'wages', projectId: 'North house', status: 'approved', weekStart: '2026-11-02', weekEnd: '2026-11-08', grossCents: 4_000_000, payableCents: 3_000_000 }];
  state.payments = [{ projectId: 'North house', date: '2026-11-04', amountCents: 1_000_000 }, { projectId: 'South house', date: '2026-11-20', amountCents: 4_000_000 }, { projectId: 'North house', date: '2026-11-20', amountCents: 800_000_000, reversedAt: today }];
  state.advances = [{ projectId: 'North house', date: '2026-11-02', amountCents: 1_000_000, allocations: [] }];
  state.suite.receipts = [{ projectId: 'North house', date: '2026-11-15', amountCents: 10_000_000 }, { projectId: 'South house', date: '2026-11-23', amountCents: 6_000_000 }, { projectId: 'North house', date: '2026-11-23', amountCents: 500_000_000, voidedAt: today }];
  return state;
}

test('principal home opens company health while direct project links and other roles retain their views', () => {
  assert.equal(workspaceHomeView('admin'), 'company');
  assert.equal(workspaceHomeView('admin', 'finance'), 'finance');
  for (const role of ['foreman', 'pm', 'accounts', 'finance', 'client']) {
    assert.equal(workspaceHomeView(role), 'overview');
    assert.notEqual(previewViewForRole(role, 'company'), 'company');
    assert.throws(() => health.companyHealth(fixture(), { ...principal, role }, health.healthPeriod('all', today, today)), /principal/);
  }
});

test('all-time company results sum every live project and keep cash, advances, incurred costs and sample data distinct', () => {
  const result = health.companyHealth(fixture(), principal, health.healthPeriod('all', today, today));
  assert.equal(result.projects.length, 3);
  assert.equal(result.profit, 36_000_000);
  assert.equal(result.costs, 26_000_000);
  assert.deepEqual(result.cash, { received: 19_000_000, paid: 8_000_000, net: 11_000_000 });
  assert.equal(result.active, 2); assert.equal(result.completed, 1); assert.equal(result.averageProgress, 50);
  assert.equal(result.chart.reduce((sum, row) => sum + row.received, 0), 16_000_000, 'undated opening money is outside the trend');
  assert.equal(health.companyHealth(fixture(), principal, result.period, true).profit, 999_000_000);
  assert.equal(health.companyHealth(fixture(), principal, result.period, 'workspace').profit, 1_035_000_000, 'an explicitly fictional workspace also includes projects created during its setup rehearsal');
});

test('monthly profit is the difference in cumulative reviews, while a completed unchanged project contributes zero', () => {
  const result = health.companyHealth(fixture(), principal, health.healthPeriod('month', '2026-11-15', today));
  assert.equal(result.profit, 16_000_000);
  assert.equal(result.earned, 40_000_000);
  assert.equal(result.reviewedCosts, 24_000_000);
  assert.equal(result.reviewed, 3);
  assert.equal(result.costs, 9_000_000);
  assert.deepEqual(result.cash, { received: 16_000_000, paid: 6_000_000, net: 10_000_000 });
  assert.equal(result.chart.reduce((sum, row) => sum + row.received, 0), result.cash.received);
  assert.equal(result.chart.reduce((sum, row) => sum + row.paid, 0), result.cash.paid);
});

test('missing period boundaries and unknown project reviews remain unknown rather than becoming zero or lifetime profit', () => {
  const state = fixture(); state.audit = [];
  state.projects.push(project('Unreviewed site'));
  const period = health.healthPeriod('month', '2026-11-15', today);
  const result = health.companyHealth(state, principal, period);
  assert.equal(result.reviewed, 2);
  assert.equal(result.profit, -5_000_000);
  const north = result.projects.find(row => row.project.id === 'North house');
  assert.equal(north.finance.profit, null); assert.equal(north.finance.needsOpening, true); assert.equal(north.finance.openingDate, '2026-10-31');
  assert.equal(result.projects.find(row => row.project.id === 'Unreviewed site').finance.profit, null);
});

test('weekly boundaries and revised finance snapshots reconcile without counting repeated cumulative reviews twice', () => {
  const state = fixture(); state.projects = state.projects.slice(0, 1);
  state.audit.push({ projectId: 'North house', action: 'finance.review.save', before: review('2026-11-29', 45_000_000, 14_000_000, { staffCostCents: 3_000_000, overheadCents: 2_000_000, revision: 3 }) });
  state.suite.finance.reviews['North house'].revision = 4;
  state.audit.push({ projectId: 'North house', action: 'finance.review.save', before: { ...state.suite.finance.reviews['North house'], earnedRevenueCents: 49_000_000, revision: 2 } });
  const result = health.companyHealth(state, principal, health.healthPeriod('week', '2026-12-01', today));
  assert.equal(result.profit, 5_000_000); assert.equal(result.reviewed, 1);
  assert.deepEqual(result.chart.map(row => row.start), ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']);
});

test('periods handle leap days, Monday weeks crossing years, current partial periods and future or malformed dates', () => {
  assert.equal(health.healthPeriod('month', '2024-02-29', today).end, '2024-02-29');
  assert.deepEqual(health.healthPeriod('week', '2027-01-02', '2027-01-02'), { kind: 'week', anchor: '2027-01-02', start: '2026-12-28', end: '2027-01-02' });
  assert.equal(health.healthPeriod('year', today, today).end, today);
  assert.equal(health.shiftHealthPeriod(health.healthPeriod('month', '2024-03-31', today), -1, today).start, '2024-02-01');
  for (const [kind, day] of [['month', '2026-02-31'], ['month', '2027-01-01'], ['wrong', today]]) assert.throws(() => health.healthPeriod(kind, day, today));
});

test('schedule signals distinguish deadlines, delayed forecasts, missing updates, slow progress and completed sites', () => {
  const state = fixture(), project = state.projects[0];
  assert.equal(health.projectSchedule(state, project, '2026-11-30').status, 'on-track');
  project.progress = 10; state.reports[0].progress = 10;
  assert.equal(health.projectSchedule(state, project, '2026-11-30').status, 'at-risk');
  state.suite.projectDetails[project.id].estimatedCompletion = '2027-01-15';
  assert.equal(health.projectSchedule(state, project, '2026-11-30').status, 'off-track');
  assert.equal(health.projectSchedule(state, project, '2027-01-01').daysLate, 1);
  assert.equal(health.projectSchedule(state, state.projects[2], today).status, 'complete');
  assert.equal(health.projectSchedule(state, state.projects[3], today).status, 'dates-needed');
  state.suite.projectDetails[project.id].estimatedCompletion = '2026-12-20';
  assert.equal(health.projectSchedule(state, project, '2026-12-20').status, 'update-needed');
});

test('historical site views use dated reports and programme snapshots, including only time variations accepted by the cutoff', () => {
  const state = fixture(), project = state.projects[0];
  state.reports.push(report(project.id, 25, '2026-10-31T21:30:00Z'));
  assert.equal(health.projectProgressAt(state, project, '2026-10-31').progress, null, 'Nairobi puts the late UTC update on 1 November');
  assert.equal(health.projectProgressAt(state, project, '2026-11-01').progress, 25);
  const old = { ...state.suite.projectDetails[project.id] };
  state.audit.push({ projectId: project.id, action: 'project.configure', at: '2026-12-02T08:00:00Z', before: old });
  state.suite.projectDetails[project.id].plannedCompletion = '2027-02-01';
  state.suite.variations.push({ projectId: project.id, status: 'accepted', affectsCompletion: true, days: 7, decisionAt: '2026-11-15T08:00:00Z' }, { projectId: project.id, status: 'accepted', affectsCompletion: true, days: 30, decisionAt: '2026-12-15T08:00:00Z' });
  assert.equal(health.projectSchedule(state, project, '2026-11-30').target, '2027-01-07');
  assert.equal(health.projectSchedule(state, project, '2026-11-01').target, '2026-12-31');
});

test('agreed targets persist through real commands with date validation and existing project-role authorization', () => {
  const state = normalizeState(emptyState()); state.projects = [project('configured')];
  const cmd = { id: 'configure-programme', type: 'project.configure', payload: { projectId: 'configured', startDate: '2026-11-01', plannedCompletion: '2026-12-31', estimatedCompletion: '2027-01-15' } };
  authorize(state, cmd, principal);
  const saved = executeSuite(state, cmd, principal, '2026-12-03T08:00:00Z');
  assert.equal(saved.suite.projectDetails.configured.plannedCompletion, '2026-12-31');
  assert.equal(health.projectSchedule(saved, saved.projects[0], today).status, 'off-track');
  assert.throws(() => executeSuite(state, { ...cmd, payload: { ...cmd.payload, plannedCompletion: '2026-10-31' } }, principal), /cannot precede/);
  assert.throws(() => authorize(state, cmd, { ...principal, role: 'foreman', projectRoles: { configured: 'foreman' } }), { status: 403 });
});

test('company UI exposes results and labels without relying only on color, and hides the entire view from other roles', () => {
  const state = fixture();
  const html = renderToStaticMarkup(React.createElement(CompanyDashboard, { state, actor: principal, today, onOpen() {}, onCreate() {} }));
  for (const label of ['Profit / loss', 'Delivery pulse', 'All time', 'Yearly', 'Monthly', 'Weekly', 'Cash in. Cash out.', 'Every project, in view', 'North house', 'South house', 'Overdue', 'View exact chart data']) assert.ok(html.includes(label), label);
  assert.ok(!html.includes('Sample job'), 'live company results exclude sample names and amounts');
  assert.ok(!html.includes('NaN')); assert.ok(!html.includes('undefined'));
  assert.match(html, /aria-label="Company reporting period"/); assert.match(html, /role="progressbar"/);
  const foreign = { ...principal, role: 'foreman', projectRoles: { 'North house': 'foreman' } };
  const scoped = filterState(state, foreign);
  assert.deepEqual(scoped.suite.finance.reviews, {}); assert.ok(scoped.audit.every(row => !row.before));
  assert.equal(renderToStaticMarkup(React.createElement(CompanyDashboard, { state: scoped, actor: foreign, today, onOpen() {}, onCreate() {} })), '');
});

test('an incomplete zero subtotal is presented as unreported rather than firm-wide break-even', () => {
  const state = fixture();
  delete state.suite.finance.reviews['North house']; delete state.suite.finance.reviews['South house'];
  state.audit = []; state.suite.finance.reviews['Completed job'] = review('2025-12-31', 40_000_000, 40_000_000);
  const html = renderToStaticMarkup(React.createElement(CompanyDashboard, { state, actor: principal, today, onOpen() {}, onCreate() {} }));
  assert.match(html, /Not yet reported/); assert.ok(!html.includes('Break-even'));
});
