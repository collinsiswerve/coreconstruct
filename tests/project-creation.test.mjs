import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { command, databaseFixture, moduleLoader, request } from './helpers.mjs';

const fixture = databaseFixture('create-owner', 'other-create-owner');
const load = moduleLoader(fixture);
const api = await load('app/api/workspace/route.ts');
const { returningClients } = await load('lib/project-creation.ts');
const { emptyState, projectHasBudget, dateKey } = await load('lib/domain.ts');
const { normalizeState, anomalies } = await load('lib/suite.ts');
const { filterState } = await load('lib/security.ts');
const { Modal } = await load('app/workspace-modal.tsx');
const { ProjectsPanel } = await load('app/projects-panel.tsx');
const principal = { id: 'create-owner', role: 'admin', organizationId: 'create-owner', name: 'Principal', email: 'principal@example.test', projectRoles: {} };
const today = dateKey();

function login(id) { fixture.user = { userId: id, displayName: id, email: id + '@example.test' }; }
async function post(type, payload, expected = 200, id) {
  const response = await api.POST(request('/api/workspace', command(type, payload, id), 'create-owner'));
  const body = await response.json(); assert.equal(response.status, expected, JSON.stringify(body)); return body;
}
const quick = (name, client) => ({ setup: 'quick', name, clientMode: 'new', client });

test('a new client project saves without prices or a location and remains explicitly unbudgeted', async () => {
  login('create-owner');
  const operation = 'quick-project-first';
  const input = quick('Family home', 'Sample returning client');
  const created = await post('project.create', input, 200, operation);
  const project = created.state.projects[0];
  assert.equal(project.name, 'Family home'); assert.equal(project.client, 'Sample returning client');
  assert.equal(project.location, ''); assert.equal(project.stage, 'Planning'); assert.equal(project.progress, 0);
  assert.equal(project.budgetPending, true); assert.equal(projectHasBudget(project), false);
  assert.equal(project.budgetCents, 0); assert.equal(project.contractCents, 0);
  const replay = await post('project.create', input, 200, operation);
  assert.equal(replay.version, created.version); assert.equal(replay.state.projects.length, 1);
  await post('project.create', { ...input, name: 'Another name' }, 409, operation);
  const response = await api.GET(request('/api/workspace', undefined, 'create-owner'));
  assert.equal((await response.json()).state.projects[0].name, 'Family home');
});

test('returning-client creation reuses only contact details and starts independent project records', async () => {
  login('create-owner');
  let data = await api.GET(request('/api/workspace', undefined, 'create-owner'));
  const initial = (await data.json()).state, original = initial.projects[0];
  await post('project.configure', { projectId: original.id, clientEmail: 'returning@example.test', clientPhone: '+254700000001', clientTimezone: 'Africa/Nairobi', startDate: today, plannedCompletion: '2030-12-31', estimatedCompletion: '2030-12-01', managementFeePercent: '12', brief: 'Private brief for the first job', forecastRemaining: '35000' });
  let saved = await post('expense.create', { projectId: original.id, date: today, amount: '5000', category: 'Materials', description: 'First project materials', receiptRef: 'FIRST-MATERIALS' });
  const expenseId = saved.state.expenses[0].id;
  await post('expense.approve', { expenseId, overrideReason: 'Checked the source record' });
  await post('receipt.issue', { projectId: original.id, date: today, amount: '2000', title: 'First project deposit', method: 'Cash', reference: 'FIRST-DEPOSIT' });
  saved = await post('project.create', { setup: 'quick', name: 'Second family project', location: 'Nanyuki', clientMode: 'existing', existingClientProjectId: original.id, client: 'Untrusted replacement name', budget: '999999', contract: '999999' });
  const created = saved.state.projects.at(-1), details = saved.state.suite.projectDetails[created.id];
  assert.notEqual(created.id, original.id); assert.equal(created.client, original.client);
  assert.equal(created.clientSourceProjectId, original.id); assert.equal(created.budgetPending, true);
  assert.equal(created.budgetCents + created.contractCents, 0);
  assert.equal(details.clientEmail, 'returning@example.test'); assert.equal(details.clientPhone, '+254700000001');
  assert.equal(details.brief, ''); assert.equal(details.startDate, ''); assert.equal(details.estimatedCompletion, '');
  assert.equal(details.managementFeeBps, 0); assert.equal(details.forecastRemainingCents, 0);
  for (const rows of [saved.state.expenses, saved.state.suite.receipts, saved.state.wagebills, saved.state.suite.drawings]) assert.equal(rows.filter(row => row.projectId === created.id).length, 0);
  assert.equal(saved.state.suite.finance.reviews[created.id], undefined);
  assert.equal(saved.state.projects[0].name, original.name);
  assert.equal(saved.state.expenses[0].projectId, original.id);
  const clients = returningClients(saved.state);
  assert.equal(clients.length, 1); assert.equal(clients[0].projectId, created.id, 'the latest job represents the explicitly reused client');
  assert.equal(fixture.db.prepare('SELECT COUNT(*) AS n FROM invitations').get().n, 0);
});

test('deferring a budget does not generate a false overspend and it can be set later without inventing a contract', async () => {
  login('create-owner');
  const response = await api.GET(request('/api/workspace', undefined, 'create-owner'));
  let state = (await response.json()).state, project = state.projects[0];
  assert.equal(anomalies(state, project.id).some(row => row.kind === 'allowance'), false);
  const update = { projectId: project.id, name: project.name, client: project.client, location: '', stage: 'Planning', progress: 0, mode: 'fixed', contract: '' };
  let saved = await post('project.update', { ...update, budget: '' });
  assert.equal(saved.state.projects[0].budgetPending, true);
  saved = await post('project.update', { ...update, budget: '1000' });
  project = saved.state.projects[0]; assert.equal(projectHasBudget(project), true); assert.equal(project.budgetCents, 100000);
  assert.equal(project.contractCents, 0); assert.equal(anomalies(saved.state, project.id).some(row => row.kind === 'allowance'), true);
  saved = await post('project.update', { ...update, budget: '' });
  assert.equal(saved.state.projects[0].budgetCents, 100000, 'a blank edit preserves a confirmed budget');
  await post('project.update', { ...update, budget: '-1' }, 400);
});

test('client choices remain firm-scoped and creation remains principal-only', async () => {
  login('other-create-owner');
  const foreign = await api.POST(request('/api/workspace', command('project.create', quick('Foreign job', 'Foreign confidential client')), 'other-create-owner'));
  const foreignProject = (await foreign.json()).state.projects[0];
  login('create-owner');
  const denied = await post('project.create', { setup: 'quick', name: 'Cross-firm attempt', clientMode: 'existing', existingClientProjectId: foreignProject.id }, 400);
  assert.ok(!JSON.stringify(denied).includes('Foreign confidential client'));
  await post('project.create', quick('No client name', ''), 400);
  await post('project.create', { setup: 'quick', name: 'Invalid mode', clientMode: 'missing' }, 400);
  const response = await api.GET(request('/api/workspace', undefined, 'create-owner'));
  const state = (await response.json()).state, assignedId = state.projects.at(-1).id;
  fixture.db.prepare('INSERT INTO memberships (id,organization_id,user_id,email,display_name,role,project_roles,active) VALUES (?,?,?,?,?,?,?,1)')
    .run('create-foreman', 'create-owner', 'create-foreman', 'create-foreman@example.test', 'Foreman', 'foreman', JSON.stringify({ [assignedId]: 'foreman' }));
  login('create-foreman');
  await post('project.create', quick('Denied job', 'Denied client'), 403);
  const scoped = filterState(state, { ...principal, role: 'foreman', projectRoles: { [assignedId]: 'foreman' } });
  assert.ok(scoped.projects.every(project => project.clientSourceProjectId === undefined));
});

test('the quick form contains basic details, while the directory distinguishes unset budgets and sample data', () => {
  const state = normalizeState(emptyState());
  const html = renderToStaticMarkup(React.createElement(Modal, { dialog: { kind: 'project' }, state, workers: [], role: 'admin', actorName: 'Principal', week: '2026-11-30', saving: false, error: '', canApprove: true, close() {}, open() {}, command: async () => true }));
  for (const text of ['New project', 'Project name', 'New client', 'Existing client', 'Client name', 'Location (optional)', 'Create project']) assert.ok(html.includes(text), text);
  assert.ok(!html.includes('name="budget"')); assert.ok(!html.includes('name="contract"'));
  assert.ok(!html.includes('name="mode"'));
  const live = { id: 'live', name: 'New live project', client: 'Real client', location: '', budgetCents: 0, budgetPending: true, contractCents: 0, stage: 'Planning', progress: 0, demo: false, createdAt: '2026-12-03T08:00:00Z' };
  const directory = renderToStaticMarkup(React.createElement(ProjectsPanel, { projects: [live, { ...live, id: 'sample', name: 'Sample hidden', demo: true }], onCreate() {}, onOpen() {} }));
  assert.ok(directory.includes('Real client')); assert.ok(directory.includes('Not set')); assert.ok(!directory.includes('Sample hidden'));
  const offline = renderToStaticMarkup(React.createElement(ProjectsPanel, { projects: [live], online: false, onCreate() {}, onOpen() {} }));
  assert.ok(offline.includes('Connect to view')); assert.ok(!offline.includes('KSh'));
});

test('legacy clients with equal names are not silently merged and sample identities are excluded', () => {
  const state = normalizeState(emptyState());
  const project = { client: 'Same name', name: 'First old job', createdAt: '2026-11-01T00:00:00Z', demo: false };
  state.projects = [{ ...project, id: 'one' }, { ...project, id: 'two', name: 'Different old job' }, { ...project, id: 'sample', demo: true }];
  assert.equal(returningClients(state).length, 2);
});
