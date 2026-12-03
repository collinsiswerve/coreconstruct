import assert from 'node:assert/strict';
import { test } from 'node:test';
import { command, databaseFixture, moduleLoader, request } from './helpers.mjs';

const approvedEmail = 'pilot.owner@example.invalid';

async function setup() {
  const fixture = databaseFixture('existing-owner');
  fixture.env.CORECONSTRUCT_BOOTSTRAP_EMAILS = '  PILOT.OWNER@EXAMPLE.INVALID  ';
  const load = moduleLoader(fixture);
  const workspace = await load('app/api/workspace/route.ts');
  const { mayOpenWorkspace } = await load('lib/server.ts');
  const login = (id, email = id + '@example.invalid') => {
    fixture.user = { userId: id, email, displayName: id };
  };
  const get = org => workspace.GET(request('/api/workspace', undefined, org));
  const post = (type, payload, org) => workspace.POST(request('/api/workspace', command(type, payload), org));
  const count = table => fixture.db.prepare('SELECT count(*) AS count FROM ' + table).get().count;
  const check = async (response, status) => {
    const value = await response.json();
    assert.equal(response.status, status, JSON.stringify(value));
    return value;
  };
  return { fixture, load, login, get, post, count, check, mayOpenWorkspace };
}

test('an approved personal email creates its own firm and persists data across visits', async () => {
  const { fixture, login, get, post, count, check, mayOpenWorkspace } = await setup();
  login('existing-owner');
  await check(await get(), 200);
  await check(await post('firm.update', { name: 'Existing private firm' }), 200);
  await check(await post('project.create', { name: 'Existing private project', location: 'Example site', budget: '1000', contract: '1500' }), 200);

  login('personal-account', 'PILOT.OWNER@EXAMPLE.INVALID');
  assert.equal(await mayOpenWorkspace(fixture.user), true);
  await check(await get('existing-owner'), 403);
  assert.equal(count('organizations'), 1);
  const first = await check(await get(), 200);
  assert.equal(first.actor.role, 'admin');
  assert.equal(first.actor.organizationId, 'personal-account');
  assert.equal(first.state.projects.length, 0);
  assert.equal(first.organizations.length, 1);
  assert.equal(fixture.db.prepare('SELECT email FROM memberships WHERE user_id=?').get('personal-account').email, approvedEmail);
  await check(await post('firm.update', { name: 'Personal test firm' }), 200);
  await check(await post('project.create', { name: 'Phone entry test', location: 'Example site', budget: '1000', contract: '1500' }), 200);

  const returning = await check(await get(), 200);
  assert.equal(returning.state.firm, 'Personal test firm');
  assert.equal(returning.state.projects[0].name, 'Phone entry test');
  assert.equal(count('organizations'), 2);
  assert.equal(count('memberships'), 2);
  login('existing-owner');
  const original = await check(await get(), 200);
  assert.equal(original.state.firm, 'Existing private firm');
  assert.deepEqual(original.state.projects.map(project => project.name), ['Existing private project']);
});

test('unapproved identities cannot claim a configured email through submitted fields or headers', async () => {
  const { fixture, load, login, get, post, count, check, mayOpenWorkspace } = await setup();
  await check(await get(), 401);
  for (const email of ['another@example.invalid', 'pilot.owner+alias@example.invalid', 'notpilot.owner@example.invalid']) {
    login('unknown-person', email);
    assert.equal(await mayOpenWorkspace(fixture.user), false);
    await check(await get(), 403);
    await check(await post('firm.update', { name: 'Unapproved firm', email: approvedEmail }), 403);
  }
  const workspace = await load('app/api/workspace/route.ts');
  const spoofed = new Request('https://pilot.example/api/workspace?email=' + encodeURIComponent(approvedEmail), {
    headers: { 'oai-authenticated-user-email': approvedEmail, 'x-coreconstruct-user': fixture.user.userId },
  });
  await check(await workspace.GET(spoofed), 403);
  assert.equal(count('organizations'), 0);
  assert.equal(count('memberships'), 0);
});

test('removing an unused personal-email approval prevents initial setup', async () => {
  const { fixture, login, get, count, check, mayOpenWorkspace } = await setup();
  login('personal-account', approvedEmail);
  assert.equal(await mayOpenWorkspace(fixture.user), true);
  fixture.env.CORECONSTRUCT_BOOTSTRAP_EMAILS = '';
  assert.equal(await mayOpenWorkspace(fixture.user), false);
  await check(await get(), 403);
  assert.equal(count('organizations'), 0);
});

test('an approved email cannot revive a revoked membership or be reclaimed by another account', async () => {
  const { fixture, login, get, count, check, mayOpenWorkspace } = await setup();
  login('personal-account', approvedEmail);
  await check(await get(), 200);
  fixture.db.prepare('UPDATE memberships SET active=0 WHERE user_id=?').run('personal-account');
  assert.equal(await mayOpenWorkspace(fixture.user), false);
  await check(await get(), 403);
  login('different-provider-account', approvedEmail);
  assert.equal(await mayOpenWorkspace(fixture.user), false);
  await check(await get(), 403);
  fixture.env.CORECONSTRUCT_BOOTSTRAP_EMAILS += ',replacement@example.invalid';
  login('personal-account', 'replacement@example.invalid');
  await check(await get(), 403);
  assert.equal(count('organizations'), 1);
  assert.equal(count('memberships'), 1);
});

test('concurrent first visits create only one firm for the approved email', async () => {
  const { login, get, count } = await setup();
  login('first-account', approvedEmail);
  const first = get();
  login('second-account', approvedEmail);
  const second = get();
  const responses = await Promise.all([first, second]);
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 403]);
  assert.equal(count('organizations'), 1);
  assert.equal(count('memberships'), 1);
});

test('an existing invited member keeps their assigned role despite personal-email approval', async () => {
  const { fixture, load, login, get, post, count, check } = await setup();
  const team = await load('app/api/team/route.ts');
  const invitations = await load('app/api/invitations/route.ts');
  login('existing-owner');
  await check(await get(), 200);
  const ready = await check(await post('project.create', { name: 'Assigned project', location: 'Example site', budget: '1000', contract: '1500' }), 200);
  const projectId = ready.state.projects[0].id;
  const invite = await check(await team.POST(request('/api/team', { action: 'invite', email: approvedEmail, projectRoles: { [projectId]: 'foreman' } }, 'existing-owner')), 200);
  login('personal-account', approvedEmail);
  const token = new URL(invite.inviteUrl).pathname.split('/').at(-1);
  await check(await invitations.POST(request('/api/invitations', { token })), 200);
  const joined = await check(await get(), 200);
  assert.equal(joined.actor.organizationId, 'existing-owner');
  assert.equal(joined.actor.role, 'foreman');
  assert.deepEqual(joined.actor.projectRoles, { [projectId]: 'foreman' });
  assert.equal(count('organizations'), 1);
  assert.equal(fixture.db.prepare('SELECT role FROM memberships WHERE user_id=?').get('personal-account').role, 'foreman');
});
