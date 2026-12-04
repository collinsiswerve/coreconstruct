import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { strToU8, zipSync } from 'fflate';
import { command, databaseFixture, moduleLoader, request } from './helpers.mjs';

const fixture = databaseFixture('document-owner', 'other-document-owner'), load = moduleLoader(fixture);
const api = await load('app/api/workspace/route.ts'), files = await load('app/api/files/route.ts'), download = await load('app/api/files/[id]/route.ts');
const { documentSections } = await load('lib/project-documents.ts');
const { detectUploadContent } = await load('lib/upload-content.ts');
let projectId, secondProject, briefId, deedId, briefFile, deedFile, pdfBytes, drawing1, drawing2;
const owner = 'document-owner';
function login(id, role, assignments) {
  fixture.user = { userId: id, displayName: id, email: id + '@example.test' };
  if (role) fixture.db.prepare('INSERT INTO memberships (id,organization_id,user_id,email,display_name,role,project_roles,active) VALUES (?,?,?,?,?,?,?,1) ON CONFLICT(id) DO UPDATE SET role=excluded.role, project_roles=excluded.project_roles')
    .run(owner + ':' + id, owner, id, id + '@example.test', id, role, JSON.stringify(assignments || { [projectId]: role }));
}
async function post(type, payload, status = 200, id) {
  const response = await api.POST(request('/api/workspace', command(type, payload, id), owner));
  const body = await response.json(); assert.equal(response.status, status, JSON.stringify(body)); return body;
}
async function read() { return (await api.GET(request('/api/workspace', undefined, owner))).json(); }
async function upload(section, name = 'attachment.pdf', bytes = pdfBytes, type = 'application/pdf', status = 200, pid = projectId, key) {
  const form = new FormData(); form.set('projectId', pid); form.set('category', section === 'drawing' ? section : 'project-document:' + section);
  form.set('file', new File([bytes], name, { type })); if (key) form.set('uploadKey', key);
  const response = await files.POST(new Request('https://pilot.example/api/files', { method: 'POST', headers: { Origin: 'https://pilot.example', 'x-organization-id': owner }, body: form }));
  const result = await response.json(); assert.equal(response.status, status, JSON.stringify(result)); return result.file?.id;
}
const getFile = id => download.GET(request('/api/files/' + id, undefined, owner), { params: Promise.resolve({ id }) });
const word = zipSync({ '[Content_Types].xml': strToU8('<Types><Override ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml" /></Types>'), 'word/document.xml': strToU8('<document>Fictional client requirements</document>') });
const wav = new Uint8Array(48); wav.set(strToU8('RIFF'), 0); wav.set(strToU8('WAVE'), 8);

test('document upload detection supports Word and audio while rejecting renamed executable and invalid Office files', () => {
  assert.equal(detectUploadContent(word, 'brief.docx', 'application/octet-stream'), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  assert.equal(detectUploadContent(wav, 'brief.wav'), 'audio/wav');
  assert.equal(detectUploadContent(strToU8('item,quantity\nCement,10'), 'boq.csv'), 'text/csv');
  assert.throws(() => detectUploadContent(strToU8('<script>bad</script>'), 'deed.pdf'));
  assert.throws(() => detectUploadContent(zipSync({ 'word/document.xml': strToU8('incomplete') }), 'brief.docx'));
});

test('all twelve sections are available; notes and multiple private attachment types persist through the real routes', async () => {
  login(owner);
  let result = await post('project.create', { setup: 'quick', clientMode: 'new', name: 'Documents fixture', client: 'Fictional client' }); projectId = result.state.projects[0].id;
  result = await post('project.create', { setup: 'quick', clientMode: 'new', name: 'Second documents fixture', client: 'Other fictional client' }); secondProject = result.state.projects.at(-1).id;
  const pdf = await PDFDocument.create(); pdf.addPage(); pdfBytes = await pdf.save();
  assert.equal(documentSections.length, 12);
  briefFile = await upload('client-brief', 'client-brief.docx', word, 'application/octet-stream');
  const audio = await upload('client-brief', 'client-brief.wav', wav, 'audio/wav');
  const once = command('project.document.save', { projectId, section: 'client-brief', title: 'Initial requirements', notes: 'Three bedrooms, shaded terrace.\nReview the budget with the client.', attachmentFields: ['attachmentA', 'attachmentB'], attachmentA: briefFile, attachmentB: audio });
  result = await post(once.type, once.payload, 200, once.id); briefId = result.state.suite.projectDocuments[0].id;
  assert.equal(result.state.suite.projectDocuments[0].files.length, 2);
  assert.equal(result.state.suite.projectDocuments[0].files[0].name, 'client-brief.docx');
  assert.equal(result.state.suite.projectDetails[projectId].brief, once.payload.notes);
  const replay = await post(once.type, once.payload, 200, once.id); assert.equal(replay.version, result.version); assert.equal(replay.state.suite.projectDocuments.length, 1);
  for (const section of documentSections.filter(section => !section.drawing && section.id !== 'client-brief')) {
    const fileId = await upload(section.id);
    result = await post('project.document.save', { projectId, section: section.id, notes: 'Important note for ' + section.id, attachmentFields: ['attachmentA'], attachmentA: fileId });
    if (section.id === 'land-ownership') { deedId = result.state.suite.projectDocuments.at(-1).id; deedFile = fileId; }
  }
  const fetched = await read(); assert.equal(fetched.state.suite.projectDocuments.length, 9);
  assert.equal(fetched.state.suite.projectDocuments.find(record => record.id === briefId).notes, once.payload.notes);
  const officeFile = await getFile(briefFile); assert.equal(officeFile.status, 200); assert.match(officeFile.headers.get('Content-Disposition'), /^attachment/); assert.deepEqual(new Uint8Array(await officeFile.arrayBuffer()), word);
  const audioFile = await getFile(audio); assert.equal(audioFile.headers.get('Content-Type'), 'audio/wav');
});

test('notes edit keeps saved attachments, detects concurrent changes and rejects spoofed file metadata and cross-section references', async () => {
  login(owner); let before = await read(); const brief = before.state.suite.projectDocuments.find(record => record.id === briefId);
  const result = await post('project.document.save', { projectId, documentId: briefId, expectedUpdatedAt: brief.updatedAt, notes: 'Confirmed requirements', documentFiles: [{ fileId: deedFile, name: 'forged' }] });
  const updated = result.state.suite.projectDocuments.find(record => record.id === briefId);
  assert.equal(updated.files.length, 2); assert.ok(!updated.files.some(file => file.fileId === deedFile));
  await post('project.document.save', { projectId, documentId: briefId, expectedUpdatedAt: brief.updatedAt, notes: 'Stale edit' }, 409);
  await post('project.document.save', { projectId, section: 'client-brief', notes: 'Wrong category', attachmentFields: ['attachmentA'], attachmentA: deedFile }, 403);
  await post('project.document.save', { projectId: secondProject, section: 'client-brief', notes: 'Wrong project', attachmentFields: ['attachmentA'], attachmentA: briefFile }, 403);
  await post('project.document.save', { projectId, section: 'nca', notes: '' }, 400);
  await post('project.document.save', { projectId, section: 'nca', notes: 'bad', attachmentFields: ['attachmentA', 'attachmentA'], attachmentA: deedFile }, 400);
  before = await read(); assert.equal(before.state.suite.projectDocuments.length, 9);
  await upload('land-ownership', 'record.wav', wav, 'audio/wav', 400);
  await upload('boq', 'quantities.csv', strToU8('description,quantity\nConcrete,25'), 'text/csv');
  const key = 'retry-document-upload.attachmentA'; const first = await upload('survey-map', 'map.pdf', pdfBytes, 'application/pdf', 200, projectId, key); const again = await upload('survey-map', 'map.pdf', pdfBytes, 'application/pdf', 200, projectId, key); assert.equal(again, first);
});

test('document permissions protect title deeds and notes on direct downloads, edits and filtered workspaces', async () => {
  for (const role of ['architect', 'foreman', 'client', 'accounts', 'finance', 'pm']) {
    login('documents-' + role, role);
    const workspace = await read();
    assert.equal(workspace.state.suite.projectDocuments.some(record => record.id === deedId), role === 'pm', role);
    const deed = await getFile(deedFile); assert.equal(deed.status, role === 'pm' ? 200 : role === 'accounts' || role === 'finance' ? 404 : 403, role);
    const brief = await getFile(briefFile); assert.equal(brief.status, role === 'pm' || role === 'architect' ? 200 : role === 'accounts' || role === 'finance' ? 404 : 403, role);
    if (role !== 'pm') await post('project.document.save', { projectId, section: 'land-ownership', notes: 'Unauthorised deed note' }, 403);
  }
  login('documents-architect'); await post('project.document.save', { projectId, section: 'survey-map', notes: 'Architect’s boundary check' });
  await upload('contract', 'contract.pdf', pdfBytes, 'application/pdf', 403);
  login('documents-pm-only-second', 'pm', { [secondProject]: 'pm' });
  await post('project.document.save', { projectId: secondProject, documentId: deedId, expectedUpdatedAt: '', notes: 'Project ID spoof' }, 403);
  assert.equal((await getFile(deedFile)).status, 403);
  login('other-document-owner'); await api.GET(request('/api/workspace', undefined, 'other-document-owner')); assert.equal((await getFile(deedFile)).status, 403);
});

test('drawing revision history separates disciplines and safely retains the current issue until its replacement is issued', async () => {
  login(owner);
  const file1 = await upload('drawing', 'A-101-r1.pdf'); let result = await post('drawing.add', { projectId, title: 'Floor plan', sheetCode: '101', discipline: 'Architectural', notes: 'First layout', fileId: file1, contentType: 'text/html', fileName: 'spoof' });
  drawing1 = result.state.suite.drawings.at(-1); assert.equal(drawing1.contentType, 'application/pdf'); assert.equal(drawing1.fileName, 'A-101-r1.pdf');
  await post('drawing.issue', { drawingId: drawing1.id }); await post('drawing.publish', { drawingId: drawing1.id, published: true });
  const structural = await upload('drawing', 'S-101.pdf'); result = await post('drawing.add', { projectId, title: 'Foundation', sheetCode: '101', discipline: 'Structural', fileId: structural }); const s1 = result.state.suite.drawings.at(-1); assert.equal(s1.revision, 1); await post('drawing.issue', { drawingId: s1.id });
  const file2 = await upload('drawing', 'A-101-r2.pdf'); result = await post('drawing.add', { projectId, title: 'Floor plan update', sheetCode: '101', discipline: 'Architectural', notes: 'Kitchen revised', fileId: file2 }); drawing2 = result.state.suite.drawings.at(-1); assert.equal(drawing2.revision, 2);
  assert.equal(result.state.suite.drawings.find(row => row.id === drawing1.id).status, 'current');
  login('documents-foreman'); assert.equal((await getFile(file1)).status, 200); assert.equal((await getFile(file2)).status, 410);
  login(owner); result = await post('drawing.issue', { drawingId: drawing2.id });
  assert.equal(result.state.suite.drawings.find(row => row.id === drawing1.id).status, 'superseded'); assert.equal(result.state.suite.drawings.find(row => row.id === drawing1.id).published, false);
  assert.equal(result.state.suite.drawings.find(row => row.id === s1.id).status, 'current');
  assert.equal(result.state.suite.drawings.find(row => row.id === drawing2.id).notes, 'Kitchen revised');
  const oldOffice = await getFile(file1); assert.equal(oldOffice.status, 200); assert.match(oldOffice.headers.get('Content-Disposition'), /SUPERSEDED/); assert.equal((await PDFDocument.load(await oldOffice.arrayBuffer())).getPageCount(), 1);
  login('documents-foreman'); assert.equal((await getFile(file1)).status, 410); assert.equal((await getFile(file2)).status, 200);
  const filtered = await read(); assert.ok(filtered.state.suite.drawings.every(row => row.status === 'current'));
  login('documents-client'); assert.equal((await getFile(file1)).status, 404); assert.equal((await getFile(file2)).status, 404);
  login(owner); result = await post('drawing.notes.update', { drawingId: drawing2.id, expectedNotes: 'Kitchen revised', notes: 'Kitchen and utility revised' }); assert.equal(result.state.suite.drawings.find(row => row.id === drawing2.id).notes, 'Kitchen and utility revised');
  await post('drawing.notes.update', { drawingId: drawing2.id, expectedNotes: 'Kitchen revised', notes: 'Stale note' }, 409);
});
