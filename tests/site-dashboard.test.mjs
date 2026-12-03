import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { moduleLoader } from './helpers.mjs';

const load = moduleLoader();
const D = await load('lib/domain.ts');
const S = await load('lib/suite.ts');
const dashboard = await load('lib/site-dashboard.ts');
const { CostOverview, FieldLog } = await load('app/site-dashboard.tsx');

function fixture() {
  const state = S.normalizeState(D.emptyState());
  state.expenses = [
    { id: 'materials', projectId: 'one', date: '2026-11-03', description: 'Cement delivered', category: 'Materials', status: 'approved', amountCents: 5000000 },
    { id: 'opening', projectId: 'one', date: '2026-11-03', description: 'Opening costs', status: 'approved', amountCents: 2000000, opening: true },
    { id: 'draft', projectId: 'one', date: '2026-11-04', description: 'Awaiting review', status: 'submitted', amountCents: 900000 },
    { id: 'other', projectId: 'two', date: '2026-11-03', description: 'Another project private record', status: 'approved', amountCents: 9900000 },
    { id: 'outside', projectId: 'one', date: '2026-10-31', description: 'Prior period', status: 'approved', amountCents: 800000 },
  ];
  state.wagebills = [
    { id: 'payroll', projectId: 'one', weekStart: '2026-11-02', status: 'approved', grossCents: 150000, payableCents: 120000, advanceCents: 30000 },
    { id: 'next-week', projectId: 'one', weekStart: '2026-11-09', status: 'approved', grossCents: 200000, payableCents: 200000, advanceCents: 0 },
    { id: 'returned', projectId: 'one', weekStart: '2026-11-02', status: 'returned', grossCents: 400000 },
  ];
  state.advances = [{ projectId: 'one', amountCents: 30000 }];
  state.payments = [{ projectId: 'one', amountCents: 100000 }];
  state.suite.media = [{ id: 'photo', projectId: 'one', fileId: 'photo-one', caption: 'Roof evidence', stage: 'Roofing', createdAt: '2026-11-04T10:00:00Z', published: false }];
  return state;
}

test('dashboard cost range reconciles approved gross costs independently of cash and opening balances', () => {
  const state = fixture();
  const points = dashboard.weeklyApprovedCosts(state, 'one', { start: '2026-11-02', end: '2026-11-15' });
  assert.deepEqual(points.map(point => point.value), [5150000, 200000]);
  state.payments.push({ projectId: 'one', amountCents: 9990000, reversedAt: '2026-11-05' });
  assert.deepEqual(dashboard.weeklyApprovedCosts(state, 'one', { start: '2026-11-02', end: '2026-11-15' }), points);
});

test('partial-week cost ranges clip expenses and date payroll to its work-week start', () => {
  const points = dashboard.weeklyApprovedCosts(fixture(), 'one', { start: '2026-11-03', end: '2026-11-09' });
  assert.deepEqual(points, [
    { start: '2026-11-03', end: '2026-11-08', value: 5000000 },
    { start: '2026-11-09', end: '2026-11-09', value: 200000 },
  ]);
  assert.equal(dashboard.weeklyApprovedCosts(fixture(), 'missing', { start: '2026-11-03', end: '2026-11-03' })[0].value, 0);
});

test('dashboard ranges reject impossible, reversed and unbounded dates', () => {
  for (const [start, end] of [['2026-02-31', '2026-03-01'], ['2026-11-15', '2026-11-02'], ['2020-01-01', '2026-01-01']]) {
    assert.throws(() => dashboard.dashboardRange(start, end));
  }
});

test('role preview retains permitted field views and replaces restricted deep links', () => {
  assert.equal(dashboard.previewViewForRole('foreman', 'field-log'), 'field-log');
  assert.equal(dashboard.previewViewForRole('foreman', 'overview'), 'overview');
  assert.equal(dashboard.previewViewForRole('foreman', 'finance'), 'overview');
  assert.equal(dashboard.previewViewForRole('accounts', 'tasks'), 'finance');
  assert.equal(dashboard.previewViewForRole('pm', 'configuration'), 'overview');
  assert.equal(dashboard.previewViewForRole('architect', 'rfis'), 'rfis');
});

test('field entry choices respect project modules and operational roles', () => {
  const state = fixture();
  assert.equal(dashboard.fieldEntryAllowed(state, 'one', 'architect', 'attendance'), false);
  assert.equal(dashboard.fieldEntryAllowed(state, 'one', 'foreman', 'advance'), false);
  assert.equal(dashboard.fieldEntryAllowed(state, 'one', 'pm', 'advance'), true);
  assert.equal(dashboard.fieldEntryAllowed(state, 'one', 'architect', 'site-photo'), true);
  for (const role of ['accounts', 'finance', 'client']) {
    for (const kind of ['attendance', 'expense', 'site-photo', 'rfi', 'action-create']) assert.equal(dashboard.fieldEntryAllowed(state, 'one', role, kind), false);
  }
  state.suite.projectDetails.one = { modules: { wages: false, portal: false } };
  for (const kind of ['attendance', 'worker', 'advance', 'site-photo']) assert.equal(dashboard.fieldEntryAllowed(state, 'one', 'admin', kind), false);
  assert.equal(dashboard.fieldEntryAllowed(state, 'one', 'foreman', 'rfi'), true);
});

test('field log shows only selected-project weekly records and links photo evidence directly', () => {
  const state = fixture();
  const html = renderToStaticMarkup(React.createElement(FieldLog, { state, projectId: 'one', week: '2026-11-02', navigate() {}, fileHref: id => '/file/' + id }));
  assert.match(html, /Cement delivered/);
  assert.match(html, /Awaiting review/);
  assert.match(html, /href="\/file\/photo-one"/);
  for (const privateText of ['Another project private record', 'Opening costs', 'Prior period']) assert.ok(!html.includes(privateText));
  state.suite.modules.portal = false;
  assert.ok(!renderToStaticMarkup(React.createElement(FieldLog, { state, projectId: 'one', week: '2026-11-02', navigate() {}, fileHref: id => id })).includes('Roof evidence'));
});

test('cost chart exposes exact approved amounts and its selected date scope', () => {
  const html = renderToStaticMarkup(React.createElement(CostOverview, { state: fixture(), projectId: 'one', week: '2026-11-02', range: { start: '2026-11-02', end: '2026-11-15' } }));
  assert.match(html, /Selected period total/);
  assert.match(html, /51,500/);
  assert.match(html, /53,500/);
  assert.match(html, /Opening balances are excluded/);
  assert.ok(!html.includes('NaN'));
});
