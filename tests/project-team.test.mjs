import assert from 'node:assert/strict';
import { test } from 'node:test';
import { command, databaseFixture, moduleLoader, request } from './helpers.mjs';

const owner = 'team-record-owner', fixture = databaseFixture(owner, 'other-team-record-owner'), load = moduleLoader(fixture);
const api = await load('app/api/workspace/route.ts');
const { normalizeState } = await load('lib/suite.ts');
const { emptyState } = await load('lib/domain.ts');
let projectId, secondProject;
function login(user, role, assignments) {
  fixture.user = { userId: user, displayName: user, email: user + '@example.test' };
  if (role) fixture.db.prepare('INSERT INTO memberships (id,organization_id,user_id,email,display_name,role,project_roles,active) VALUES (?,?,?,?,?,?,?,1) ON CONFLICT(id) DO UPDATE SET role=excluded.role, project_roles=excluded.project_roles')
    .run(owner + ':' + user, owner, user, user + '@example.test', user, role, JSON.stringify(assignments || { [projectId]: role }));
}
async function post(payload, status = 200, id) { const response = await api.POST(request('/api/workspace', command('project.team.update', payload, id), owner)); const body = await response.json(); assert.equal(response.status, status, JSON.stringify(body)); return body; }
async function read() { return (await api.GET(request('/api/workspace', undefined, owner))).json(); }
async function create(name) { const response = await api.POST(request('/api/workspace', command('project.create', { setup: 'quick', clientMode: 'new', name, client: 'Fictional client', startDate: '2026-12-01' }), owner)); assert.equal(response.status, 200); return (await response.json()).state.projects.at(-1).id; }

test('older workspaces normalize with no team records rather than invented people or progress', () => {
  const old = normalizeState(emptyState()); delete old.suite.projectTeam;
  assert.deepEqual(normalizeState(old).suite.projectTeam, {});
});

test('architect, engineer and QS records persist independently with the five requested areas and without account invitations', async () => {
  login(owner); projectId = await create('Team records fixture'); secondProject = await create('Other team fixture');
  const input = { name: 'Fictional consultant', progressPercent: '37.5', progress: 'Concept complete; detail drawings underway.', timeline: 'Issue the coordinated package after review.', startDate: '2026-12-01', targetDate: '2027-01-15', warning: 'Awaiting survey levels.', notes: 'Coordinate the entrance and drainage.' };
  for (const discipline of ['architect', 'engineer', 'qs']) {
    const saved = await post({ projectId, discipline, expectedVersion: 0, ...input, name: 'Fictional ' + discipline });
    const row = saved.state.suite.projectTeam[projectId][discipline];
    for (const key of ['progress', 'timeline', 'startDate', 'targetDate', 'warning', 'notes']) assert.equal(row[key], input[key], key);
    assert.equal(row.name, 'Fictional ' + discipline); assert.equal(row.progressPercent, 37.5); assert.equal(row.version, 1); assert.equal(row.updatedBy, owner);
  }
  const fetched = await read(); assert.equal(Object.keys(fetched.state.suite.projectTeam[projectId]).length, 3);
  assert.equal(fetched.state.suite.projectTeam[secondProject], undefined);
  assert.equal(fixture.db.prepare('SELECT COUNT(*) AS n FROM invitations').get().n, 0);
});

test('partial team edits preserve other consultants, client intake, programme, project details and documents; blanks clear optional values', async () => {
  login(owner); const before = await read();
  const saved = await post({ projectId, discipline: 'architect', expectedVersion: 1, name: 'Updated fictional architect', progressPercent: 0 });
  const team = saved.state.suite.projectTeam[projectId]; assert.equal(team.architect.progressPercent, 0); assert.equal(team.architect.warning, 'Awaiting survey levels.');
  assert.deepEqual(team.engineer, before.state.suite.projectTeam[projectId].engineer); assert.deepEqual(team.qs, before.state.suite.projectTeam[projectId].qs);
  for (const key of ['projectDetails', 'projectDocuments', 'finance', 'modules']) assert.deepEqual(saved.state.suite[key], before.state.suite[key], key);
  assert.deepEqual(saved.state.projects, before.state.projects);
  const cleared = await post({ projectId, discipline: 'architect', expectedVersion: 2, progressPercent: '', warning: '', startDate: '', targetDate: '' });
  const row = cleared.state.suite.projectTeam[projectId].architect; assert.equal(row.progressPercent, undefined); assert.equal(row.warning, ''); assert.equal(row.targetDate, ''); assert.equal(row.startDate, '');
  assert.equal(row.timeline, 'Issue the coordinated package after review.');
});

test('invalid progress, impossible or reversed dates, overlong notes and unsupported roles fail atomically', async () => {
  login(owner); const before = await read();
  for (const bad of [{ progressPercent: '-1' }, { progressPercent: '101' }, { progressPercent: 'NaN' }, { progressPercent: '0x10' }, { progressPercent: '1e2' }, { progressPercent: '1.25' }, { progressPercent: false }, { startDate: '2027-02-30' }, { startDate: '2027-01-16', targetDate: '2027-01-15' }, { name: 'a'.repeat(161) }, { notes: 'a'.repeat(6001) }, { warning: { message: 'not plain text' } }]) await post({ projectId, discipline: 'engineer', expectedVersion: 1, ...bad }, 400);
  await post({ projectId, discipline: 'foreman', expectedVersion: 0, name: 'Placeholder' }, 400);
  await post({ projectId: secondProject, discipline: 'architect', expectedVersion: 0 }, 400);
  const after = await read(); assert.equal(after.version, before.version); assert.deepEqual(after.state.suite.projectTeam, before.state.suite.projectTeam);
});

test('exact retries do not duplicate edits and stale versions cannot overwrite saved team details', async () => {
  login(owner); const id = 'save-qs-team-record-once';
  const input = { projectId, discipline: 'qs', expectedVersion: 1, progressPercent: 100, warning: '', notes: 'QS package complete.' };
  const saved = await post(input, 200, id); assert.equal(saved.state.suite.projectTeam[projectId].qs.version, 2);
  const replay = await post(input, 200, id); assert.equal(replay.version, saved.version); assert.deepEqual(replay.state.suite.projectTeam, saved.state.suite.projectTeam);
  await post({ ...input, notes: 'A different operation' }, 409, id);
  await post({ ...input, notes: 'Stale overwrite' }, 409);
  assert.equal((await read()).state.suite.projectTeam[projectId].qs.notes, 'QS package complete.');
});

test('only the principal or assigned PM can read and update project team records, including when the PM has a different firm role', async () => {
  for (const role of ['architect', 'foreman', 'finance', 'accounts', 'client', 'pm']) {
    login('team-record-' + role, role);
    const state = (await read()).state; assert.equal(!!state.suite.projectTeam[projectId], role === 'pm', role);
    await post({ projectId, discipline: 'engineer', expectedVersion: 1, progress: 'PM coordination update' }, role === 'pm' ? 200 : 403);
  }
  login('team-record-mixed', 'foreman', { [projectId]: 'pm', [secondProject]: 'foreman' });
  await post({ projectId, discipline: 'engineer', expectedVersion: 2, progress: 'Assigned PM update' });
  await post({ projectId: secondProject, discipline: 'engineer', expectedVersion: 0, name: 'Not allowed' }, 403);
  login('team-record-second-only', 'pm', { [secondProject]: 'pm' });
  assert.equal((await read()).state.suite.projectTeam[projectId], undefined);
  await post({ projectId, discipline: 'architect', expectedVersion: 3, name: 'Not my project' }, 403);
  login('other-team-record-owner');
  const foreign = await api.POST(request('/api/workspace', command('project.create', { setup: 'quick', clientMode: 'new', name: 'Foreign team fixture', client: 'Foreign client' }), 'other-team-record-owner'));
  const foreignProject = (await foreign.json()).state.projects.at(-1).id;
  login(owner); await post({ projectId: foreignProject, discipline: 'architect', expectedVersion: 0, name: 'Cross-firm attempt' }, 404);
});
