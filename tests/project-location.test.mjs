import assert from 'node:assert/strict';
import { test } from 'node:test';
import { command, databaseFixture, moduleLoader, request } from './helpers.mjs';

const fixture = databaseFixture('location-owner', 'other-location-owner');
const load = moduleLoader(fixture);
const api = await load('app/api/workspace/route.ts');
const { parseProjectPin, parseProjectLocation } = await load('lib/project-location.ts');
const { detailDefaults } = await load('lib/suite.ts');
let projectId;
function login(user) { fixture.user = { userId: user, displayName: user, email: user + '@example.test' }; }
async function post(type, payload, expected = 200, id) {
  const response = await api.POST(request('/api/workspace', command(type, payload, id), 'location-owner'));
  const body = await response.json(); assert.equal(response.status, expected, JSON.stringify(body)); return body;
}
async function get() { return (await api.GET(request('/api/workspace', undefined, 'location-owner'))).json(); }

test('pins accept zero and valid boundaries, reject partial or malformed coordinates, and keep unknown area distinct from zero', () => {
  assert.deepEqual(parseProjectPin('0', '0'), { latitude: 0, longitude: 0 });
  assert.deepEqual(parseProjectPin('-90', '+180'), { latitude: -90, longitude: 180 });
  assert.equal(parseProjectPin('', ''), undefined);
  for (const pin of [['1', ''], ['', '36'], ['91', '0'], ['0', '-181'], ['0x10', '0'], ['NaN', '0'], ['Infinity', '0']]) assert.throws(() => parseProjectPin(...pin));
  const empty = parseProjectLocation({}, detailDefaults(), 'Old area');
  assert.equal(empty.location, 'Old area'); assert.equal(empty.details.builtUpAreaSqm, undefined);
  const complete = parseProjectLocation({ builtUpAreaSqm: '150.25', architecturalStyle: '  Custom style  ', projectNature: 'Custom building use' }, detailDefaults(), '');
  assert.equal(complete.details.builtUpAreaSqm, 150.25); assert.equal(complete.details.architecturalStyle, 'Custom style');
  assert.equal(complete.details.projectNature, 'Custom building use');
});

test('project location, pin and design details persist without overwriting intake, programme, finance or module settings', async () => {
  login('location-owner');
  let saved = await post('project.create', { setup: 'quick', clientMode: 'new', name: 'Location sample', client: 'Sample client', clientEmail: 'sample@example.test', clientPhone: '+254700000111', clientGender: 'Not applicable', clientManager: 'Sample manager', contractType: 'Design', startDate: '2026-01-01', status: 'In progress', phase: 'Design' });
  projectId = saved.state.projects[0].id;
  saved = await post('project.configure', { projectId, ...saved.state.suite.projectDetails[projectId], plannedCompletion: '2027-12-31', estimatedCompletion: '2027-11-30', managementFeePercent: '10', forecastRemaining: '20000', geofenceMeters: 220, modules: { design: true, materials: false } });
  const before = structuredClone(saved.state);
  const input = { projectId, county: 'Kiambu', location: 'Ruaka, sample road, plot reference 12', latitude: '-1.204321', longitude: '36.774321', architecturalStyle: 'Contemporary East African', builtUpAreaSqm: '275.75', projectNature: 'Maisonette with guest wing' };
  saved = await post('project.details.update', input, 200, 'save-project-location-once');
  const project = saved.state.projects[0], details = saved.state.suite.projectDetails[projectId];
  assert.equal(project.location, input.location);
  for (const key of ['county', 'architecturalStyle', 'projectNature']) assert.equal(details[key], input[key]);
  assert.equal(details.builtUpAreaSqm, 275.75); assert.equal(details.latitude, -1.204321); assert.equal(details.longitude, 36.774321);
  for (const key of ['clientEmail', 'clientPhone', 'clientGender', 'clientManager', 'contractType', 'startDate', 'plannedCompletion', 'estimatedCompletion', 'geofenceMeters', 'forecastRemainingCents', 'managementFeeBps']) assert.equal(details[key], before.suite.projectDetails[projectId][key], key);
  assert.deepEqual(details.modules, before.suite.projectDetails[projectId].modules);
  assert.deepEqual(saved.state.suite.finance, before.suite.finance);
  assert.equal(project.budgetPending, true); assert.equal(project.status, 'In progress'); assert.equal(project.phase, 'Design');
  const reloaded = await get(); assert.deepEqual(reloaded.state.suite.projectDetails[projectId], details);
  const replay = await post('project.details.update', input, 200, 'save-project-location-once'); assert.equal(replay.version, saved.version);
  await post('project.details.update', { ...input, county: 'Nairobi' }, 409, 'save-project-location-once');
  assert.equal(fixture.db.prepare('SELECT COUNT(*) AS n FROM invitations').get().n, 0);
});

test('a pin can be changed, retained in partial updates, or deliberately cleared along with optional project details', async () => {
  login('location-owner');
  let saved = await post('project.details.update', { projectId, latitude: '0', longitude: '0' });
  assert.equal(saved.state.suite.projectDetails[projectId].latitude, 0);
  saved = await post('project.details.update', { projectId, county: 'Nairobi' });
  assert.equal(saved.state.suite.projectDetails[projectId].latitude, 0); assert.equal(saved.state.suite.projectDetails[projectId].longitude, 0);
  assert.equal(saved.state.suite.projectDetails[projectId].builtUpAreaSqm, 275.75);
  saved = await post('project.details.update', { projectId, latitude: '', longitude: '', builtUpAreaSqm: '', location: '', architecturalStyle: '', projectNature: '' });
  assert.equal(saved.state.suite.projectDetails[projectId].latitude, undefined); assert.equal(saved.state.suite.projectDetails[projectId].longitude, undefined);
  assert.equal(saved.state.suite.projectDetails[projectId].builtUpAreaSqm, undefined); assert.equal(saved.state.projects[0].location, '');
  assert.equal(saved.state.suite.projectDetails[projectId].clientEmail, 'sample@example.test');
});

test('invalid areas, incomplete pins and overlong text do not partially update the project', async () => {
  login('location-owner'); const before = await get();
  for (const bad of [{ builtUpAreaSqm: '0' }, { builtUpAreaSqm: '-2' }, { builtUpAreaSqm: '1.001' }, { builtUpAreaSqm: 'NaN' }, { builtUpAreaSqm: '100000001' }, { latitude: '-1' }, { latitude: '-91', longitude: '36' }, { county: 'x'.repeat(81) }, { architecturalStyle: 'x'.repeat(121) }, { projectNature: 'x'.repeat(121) }]) {
    await post('project.details.update', { projectId, location: 'Must not partially save', ...bad }, 400);
  }
  const after = await get(); assert.equal(after.version, before.version);
  assert.deepEqual(after.state.projects, before.state.projects); assert.deepEqual(after.state.suite.projectDetails, before.state.suite.projectDetails);
});

test('only the principal or assigned PM can update project details and another firm’s pin remains inaccessible', async () => {
  for (const role of ['foreman', 'architect', 'finance', 'accounts', 'client', 'pm']) {
    const user = 'location-' + role;
    fixture.db.prepare('INSERT INTO memberships (id,organization_id,user_id,email,display_name,role,project_roles,active) VALUES (?,?,?,?,?,?,?,1)')
      .run(user, 'location-owner', user, user + '@example.test', role, role, JSON.stringify({ [projectId]: role }));
    login(user);
    await post('project.details.update', { projectId, projectNature: 'PM-approved project description' }, role === 'pm' ? 200 : 403);
  }
  login('other-location-owner');
  const foreign = await api.POST(request('/api/workspace', command('project.create', { setup: 'quick', clientMode: 'new', name: 'Foreign private site', client: 'Foreign client' }), 'other-location-owner'));
  const foreignProject = (await foreign.json()).state.projects[0];
  login('location-owner');
  const denied = await post('project.details.update', { projectId: foreignProject.id, latitude: '0', longitude: '0' }, 404);
  assert.ok(!JSON.stringify(denied).includes('Foreign private site'));
});
