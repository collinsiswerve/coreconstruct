'use client';

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowUpRight, Building2, Cable, Calculator, Camera, CheckCircle2, ChevronRight, FileSignature, FileText, FolderOpen, HardHat, History, Landmark, Leaf, MapPinned, Mic, NotebookPen, Paperclip, Plus, Ruler, Search, ShieldCheck, Square, Upload, X } from 'lucide-react';
import { displayDate, type Project } from '../lib/domain';
import { enabled } from '../lib/suite';
import { canReadDocumentSection, documentAccept, documentFileCategory, documentSection, documentSections, drawingSection, isDrawingSection, maxDocumentBytes, maxDocumentFiles, sameDrawingSeries, type DocumentSectionId, type RecordSectionId } from '../lib/project-documents';
import type { Actor, Drawing, ProjectDocument, Role, SuiteState } from '../lib/suite-types';
import type { UploadAttachment } from '../lib/offline';
import { useWorkspaceRuntime } from './workspace-runtime';
import { FieldInformation } from './field-information';
import { Badge } from './ui';

type Save = (type: string, payload: Record<string, unknown>, message?: string, attachments?: UploadAttachment[]) => Promise<boolean>;
const fileSize = (size: number) => size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`;
const sectionIcons = { 'client-brief': NotebookPen, 'land-ownership': Landmark, 'survey-map': MapPinned, 'land-search': Search, contract: FileSignature, 'construction-permit': ShieldCheck, architectural: Ruler, structural: Building2, mep: Cable, boq: Calculator, nema: Leaf, nca: HardHat };
function readDocumentSection(role: Role) { const value = new URLSearchParams(window.location.search).get('docSection'); return documentSections.some(section => section.id === value) && canReadDocumentSection(role, value!) ? value as DocumentSectionId : undefined; }
const drawingDisciplines = { architectural: 'Architectural', structural: 'Structural', mep: 'MEP' };

function VoiceNote({ disabled, onFile, onBusy }: { disabled: boolean; onFile: (file: File) => void; onBusy: (busy: boolean) => void }) {
  const [recording, setRecording] = useState(false), [seconds, setSeconds] = useState(0), [message, setMessage] = useState(''), [starting, setStarting] = useState(false);
  const handleFile = useRef(onFile);
  useEffect(() => { handleFile.current = onFile; }, [onFile]);
  const recorder = useRef<MediaRecorder | null>(null), stream = useRef<MediaStream | null>(null), timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined), active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; clearInterval(timer.current); if (recorder.current?.state === 'recording') recorder.current.stop(); stream.current?.getTracks().forEach(track => track.stop()); }; }, []);
  function stop() { if (recorder.current?.state === 'recording') recorder.current.stop(); }
  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setMessage('Recording is unavailable in this browser. Use Attach files to add a voice recording from your phone.'); return; }
    setStarting(true); setMessage(''); onBusy(true);
    try {
      const input = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active.current) { input.getTracks().forEach(track => track.stop()); return; }
      stream.current = input;
      const mimeType = ['audio/webm', 'audio/mp4', 'audio/ogg'].find(type => MediaRecorder.isTypeSupported(type));
      const recording = new MediaRecorder(input, { ...(mimeType && { mimeType }), audioBitsPerSecond: 64000 });
      recorder.current = recording;
      const chunks: Blob[] = [];
      recording.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recording.onerror = () => { if (active.current) setMessage('The recording stopped unexpectedly. Check the attached recording or add one from your phone.'); stop(); };
      recording.onstop = () => {
        clearInterval(timer.current); input.getTracks().forEach(track => track.stop());
        if (!active.current) return;
        setRecording(false); onBusy(false);
        const type = recording.mimeType.split(';')[0], extension = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        const file = new File(chunks, `Client-brief-voice-${new Date().toISOString().replace(/[:.]/g, '-')}.${extension}`, { type });
        if (file.size) { handleFile.current(file); setMessage('Voice note attached. Save the brief to keep it with the project.'); }
        else setMessage('No audio was captured. Try again or attach a recording from your phone.');
      };
      recording.start(1000); setSeconds(0); setRecording(true);
      let elapsed = 0;
      timer.current = setInterval(() => { elapsed++; setSeconds(elapsed); if (elapsed >= 300) stop(); }, 1000);
    } catch { onBusy(false); stream.current?.getTracks().forEach(track => track.stop()); setMessage('Microphone access was unavailable. You can type the brief or attach a recording from your phone.'); }
    finally { if (active.current) setStarting(false); }
  }
  return <div className="document-voice">
    <button type="button" className="btn" disabled={disabled || starting} onClick={() => recording ? stop() : void start()}>{recording ? <Square size={17} aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}{recording ? `Stop recording · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : starting ? 'Opening microphone…' : 'Record voice note'}</button>
    {recording && <p role="status">Recording your brief. Up to 5 minutes. Stop before saving.</p>}
    {message && <p role="status">{message}</p>}
  </div>;
}

function AttachmentPicker({ section, files, disabled, existingCount = 0, onChange, onError, onBusy }: { section: RecordSectionId; files: File[]; disabled: boolean; existingCount?: number; onChange: (files: File[]) => void; onError: (message: string) => void; onBusy: (busy: boolean) => void }) {
  const id = useId();
  function add(incoming: File[]) {
    if (existingCount + files.length + incoming.length > maxDocumentFiles) { onError('Choose up to ten files per record. Add another record for more files.'); return; }
    if (incoming.some(file => !file.size || file.size > maxDocumentBytes)) { onError('Each attachment must be between 1 byte and 8 MB. For a large set, upload smaller PDFs or add separate records.'); return; }
    onError(''); onChange([...files, ...incoming]);
  }
  return <div className="document-attachments">
    <p id={id + '-hint'} className="document-help">{section === 'client-brief' ? 'PDF, Word, photos, audio or short video.' : section === 'boq' ? 'PDF, Word, images, Excel or CSV.' : 'PDF, Word or images.'} Up to 8 MB per file and 10 files per record.</p>
    <div className="document-capture-actions">
      <label className="btn document-file-picker"><Paperclip size={17} aria-hidden="true" />Attach files<input type="file" aria-label="Attach files" aria-describedby={id + '-hint'} accept={documentAccept(section)} multiple disabled={disabled} onChange={event => { add(Array.from(event.target.files || [])); event.target.value = ''; }} /></label>
      <label className="btn document-file-picker"><Camera size={17} aria-hidden="true" />Take a photo<input type="file" aria-label="Take a photo" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={disabled} onChange={event => { add(Array.from(event.target.files || [])); event.target.value = ''; }} /></label>
    </div>
    {section === 'client-brief' && <VoiceNote disabled={disabled} onFile={file => add([file])} onBusy={onBusy} />}
    {!!files.length && <ul className="document-selected-files" aria-label="Files ready to attach">{files.map((file, index) => <li key={index}><FileText size={17} aria-hidden="true" /><span>{file.name}<small>{fileSize(file.size)} · Ready to save</small></span><button type="button" className="document-icon-button" disabled={disabled} aria-label={'Remove ' + file.name} onClick={() => onChange(files.filter((_, at) => at !== index))}><X size={18} /></button></li>)}</ul>}
  </div>;
}

function RecordEditor({ projectId, section, record, initialNotes = '', saving, command, onClose }: { projectId: string; section: RecordSectionId; record?: ProjectDocument; initialNotes?: string; saving: boolean; command: Save; onClose: () => void }) {
  const id = useId(), [title, setTitle] = useState(record?.title || ''), [notes, setNotes] = useState(record?.notes || initialNotes), [files, setFiles] = useState<File[]>([]), [error, setError] = useState(''), [capturing, setCapturing] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  async function save(event: FormEvent) {
    event.preventDefault(); if (saving || capturing) return;
    if (!notes.trim() && !files.length && !record?.files.length) { setError('Type your brief or notes, or attach at least one file.'); return; }
    const attachments = files.map((file, index) => ({ field: 'attachment' + String.fromCharCode(65 + index), file, name: file.name, category: documentFileCategory(section) }));
    if (await command('project.document.save', { projectId, section, ...(record && { documentId: record.id, expectedUpdatedAt: record.updatedAt }), title, notes, attachmentFields: attachments.map(file => file.field) }, 'Document record saved.', attachments)) onClose();
  }
  return <form className="document-editor" onSubmit={event => void save(event)} aria-label={record ? 'Edit document notes' : 'Add document record'}>
    <h3>{record ? 'Edit record' : 'Add ' + documentSection(section).label.toLowerCase()}</h3>
    {error && <p className="notice error" ref={errorRef} tabIndex={-1} role="alert">{error}</p>}
    <fieldset disabled={saving}>
      <FieldInformation id={id + '-title'} label="Record title (optional)" hint="Give this record a short name, for example Signed client brief, Title deed or Meeting notes. The section name is used if you leave this blank."><input id={id + '-title'} value={title} maxLength={160} onChange={event => setTitle(event.target.value)} placeholder={documentSection(section).label} /></FieldInformation>
      <FieldInformation id={id + '-notes'} label={section === 'client-brief' ? 'Client brief / notes' : 'Notes'} hint={section === 'client-brief' ? 'Type or paste the client’s requirements, rooms, budget expectations, priorities and decisions. Documents, photos and voice notes can be added below.' : 'Add context, conditions, important references, concerns or items that need follow-up. Notes are saved alongside this record’s attachments.'}><textarea id={id + '-notes'} value={notes} maxLength={20000} rows={section === 'client-brief' ? 8 : 5} onChange={event => setNotes(event.target.value)} placeholder={section === 'client-brief' ? 'What would the client like us to design or build?' : 'Add any information that needs to be highlighted…'} /></FieldInformation>
      {!!record?.files.length && <p className="document-help">{record.files.length} saved {record.files.length === 1 ? 'attachment stays' : 'attachments stay'} with this record. Add more below if needed.</p>}
      <AttachmentPicker section={section} files={files} disabled={saving} existingCount={record?.files.length} onChange={setFiles} onError={setError} onBusy={setCapturing} />
    </fieldset>
    <div className="document-form-actions"><button type="button" className="btn" disabled={saving || capturing} onClick={onClose}>Cancel</button><button type="submit" className="btn primary" disabled={saving || capturing}>{capturing ? 'Stop recording to save' : saving ? 'Saving…' : section === 'client-brief' ? 'Save client brief' : 'Save record'}</button></div>
  </form>;
}

function AttachmentMedia({ id, name, video }: { id: string; name: string; video: boolean }) {
  const { request } = useWorkspaceRuntime(), [source, setSource] = useState(''), [loading, setLoading] = useState(false), [error, setError] = useState('');
  const url = useRef(''), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; if (url.current) URL.revokeObjectURL(url.current); }; }, []);
  async function open() {
    setLoading(true); setError('');
    try { const response = await request('/api/files/' + encodeURIComponent(id)); if (!response.ok) throw new Error('The recording could not be opened. Try again when connected.'); const blob = await response.blob(); if (!mounted.current) return; url.current = URL.createObjectURL(blob); setSource(url.current); }
    catch (issue) { if (mounted.current) setError(issue instanceof Error ? issue.message : 'This recording is unavailable.'); }
    finally { if (mounted.current) setLoading(false); }
  }
  return source ? video ? <video controls preload="metadata" src={source} aria-label={name} /> : <audio controls preload="metadata" src={source} aria-label={name} /> : <div className="document-media-action"><button className="btn small" disabled={loading} onClick={() => void open()}>{loading ? 'Opening…' : video ? 'Play video' : 'Play recording'}</button>{error && <p className="document-help" role="alert">{error}</p>}</div>;
}

function DocumentRecord({ record, saving, onEdit }: { record: ProjectDocument; saving: boolean; onEdit: () => void }) {
  const { href } = useWorkspaceRuntime();
  return <article className="document-record">
    <header><div><h3>{record.title}</h3><p>Saved {displayDate(record.updatedAt)} · {record.updatedBy}</p></div><button className="btn small" disabled={saving} onClick={onEdit}>Edit notes</button></header>
    {record.notes && <p className="document-notes">{record.notes}</p>}
    {!!record.files.length && <ul className="document-file-list" aria-label={'Attachments for ' + record.title}>{record.files.map(file => <li key={file.fileId}><a href={href('/api/files/' + encodeURIComponent(file.fileId))} target="_blank" rel="noopener noreferrer"><FileText size={20} aria-hidden="true" /><span>{file.name}<small>{fileSize(file.size)} · Open or download</small></span><ArrowUpRight size={18} aria-hidden="true" /></a>{(file.contentType.startsWith('audio/') || file.contentType.startsWith('video/')) && <AttachmentMedia id={file.fileId} name={file.name} video={file.contentType.startsWith('video/')} />}</li>)}</ul>}
  </article>;
}

function DrawingNotes({ drawing, saving, command }: { drawing: Drawing; saving: boolean; command: Save }) {
  const id = useId(), [editing, setEditing] = useState(false), [notes, setNotes] = useState(drawing.notes || '');
  return <div className="drawing-document-notes">{editing ? <form onSubmit={async event => { event.preventDefault(); if (await command('drawing.notes.update', { drawingId: drawing.id, expectedNotes: drawing.notes || '', notes }, 'Drawing notes saved.')) setEditing(false); }}><label htmlFor={id}>Notes for revision {drawing.revision}</label><textarea id={id} rows={4} value={notes} maxLength={4000} disabled={saving} onChange={event => setNotes(event.target.value)} /><div className="document-form-actions"><button type="button" className="btn small" disabled={saving} onClick={() => setEditing(false)}>Cancel</button><button className="btn small" disabled={saving}>Save notes</button></div></form> : <>{drawing.notes && <p className="document-notes">{drawing.notes}</p>}<button className="text-button" disabled={saving} onClick={() => { setNotes(drawing.notes || ''); setEditing(true); }}>{drawing.notes ? 'Edit revision notes' : 'Add revision notes'}</button></>}</div>;
}

function DrawingEditor({ projectId, section, previous, saving, command, onClose }: { projectId: string; section: 'architectural' | 'structural' | 'mep'; previous?: Drawing; saving: boolean; command: Save; onClose: () => void }) {
  const id = useId(), [title, setTitle] = useState(previous?.title || ''), [sheet, setSheet] = useState(previous?.sheetCode || ''), [discipline, setDiscipline] = useState(previous?.discipline || drawingDisciplines[section]), [notes, setNotes] = useState(''), [file, setFile] = useState<File>(), [error, setError] = useState('');
  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (!file || !file.size || file.size > maxDocumentBytes) { setError('Attach a PDF or image up to 8 MB. A PDF can contain up to 80 pages.'); return; }
    const attachment = { field: 'fileId', file, name: file.name, category: 'drawing' };
    if (await command('drawing.add', { projectId, title, sheetCode: sheet, discipline, notes, category: 'Design drawings' }, 'Drawing uploaded as a draft. Review it, then mark it current.', [attachment])) onClose();
  }
  return <form className="document-editor" aria-label="Upload drawing revision" onSubmit={event => void save(event)}><h3>{previous ? `Add revision of ${previous.sheetCode}` : 'Upload drawing or set'}</h3><p className="document-help">Uploads start as drafts. Review the file and mark it current when it is ready for use. Each drawing or set keeps its own revision history.</p>
    {error && <p role="alert" className="notice error">{error}</p>}<fieldset disabled={saving}>
      <FieldInformation id={id + '-reference'} label="Drawing / set reference" hint="Use a consistent reference for this drawing or multi-page set, such as A-101 or Architectural set. Keep the same reference when uploading its next revision."><input id={id + '-reference'} required maxLength={60} value={sheet} readOnly={!!previous} onChange={event => setSheet(event.target.value)} placeholder="e.g. A-101" /></FieldInformation>
      <FieldInformation id={id + '-title'} label="Drawing / set title" hint="Describe what the file contains, for example Ground floor plan, Foundation layout or Electrical set."><input id={id + '-title'} required maxLength={160} value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Ground floor plan" /></FieldInformation>
      {section === 'mep' && <label className="document-field">Discipline<select value={discipline} disabled={!!previous} onChange={event => setDiscipline(event.target.value)}>{Array.from(new Set(['MEP', 'Mechanical', 'Electrical', 'Plumbing', ...(previous ? [previous.discipline] : [])])).map(item => <option key={item}>{item}</option>)}</select></label>}
      <FieldInformation id={id + '-notes'} label="Revision notes" hint="Explain what changed, what to check and any context that the team needs. These notes stay with this specific revision."><textarea id={id + '-notes'} rows={4} maxLength={4000} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Changes and instructions for this revision…" /></FieldInformation>
      <label className="document-field">Drawing file<input type="file" required accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={event => { setFile(event.target.files?.[0]); setError(''); }} /><small>PDF or image · Up to 8 MB · Up to 80 PDF pages</small></label>
    </fieldset><div className="document-form-actions"><button type="button" className="btn" disabled={saving} onClick={onClose}>Cancel</button><button className="btn primary" disabled={saving}>{saving ? 'Uploading…' : 'Upload draft'}</button></div></form>;
}

function DrawingSection({ project, section, state, role, actor, saving, command }: { project: Project; section: 'architectural' | 'structural' | 'mep'; state: SuiteState; role: Role; actor: Actor; saving: boolean; command: Save }) {
  const { href } = useWorkspaceRuntime(), [editor, setEditor] = useState<{ previous?: Drawing }>(), editorRef = useRef<HTMLDivElement>(null);
  const canWrite = ['admin', 'pm', 'architect'].includes(role), drawings = state.suite.drawings.filter(drawing => drawing.projectId === project.id && drawingSection(drawing) === section);
  const groups: Drawing[][] = [];
  for (const drawing of [...drawings].sort((a, b) => b.revision - a.revision)) { const group = groups.find(items => sameDrawingSeries(items[0], drawing)); if (group) group.push(drawing); else groups.push([drawing]); }
  function openEditor(previous?: Drawing) { setEditor({ previous }); requestAnimationFrame(() => { editorRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); editorRef.current?.focus(); }); }
  function revision(drawing: Drawing, latest: boolean) {
    const acknowledged = state.suite.acknowledgements.some(item => item.drawingId === drawing.id && item.userId === actor.id);
    return <div className="drawing-document-revision" key={drawing.id}><div className="document-revision-line"><Badge tone={drawing.status === 'current' ? 'green' : drawing.status === 'draft' ? 'amber' : 'red'}>{drawing.status === 'current' ? 'Current' : drawing.status === 'draft' ? 'Draft · not issued' : drawing.status === 'superseded' ? 'Superseded · do not use' : 'Archived · do not use'}</Badge><strong>Rev {drawing.revision}</strong>{latest && <small>Latest upload</small>}</div><h4>{drawing.title}</h4><p className="document-help">Uploaded {displayDate(drawing.uploadedAt)}{drawing.issuedAt && ` · Issued ${displayDate(drawing.issuedAt)}`}</p>
      {!canWrite && drawing.notes && <p className="document-notes">{drawing.notes}</p>}
      <div className="document-capture-actions"><a className="btn" href={href('/api/files/' + encodeURIComponent(drawing.fileId))} target="_blank" rel="noopener noreferrer"><FileText size={17} aria-hidden="true" />{drawing.status === 'current' ? 'Open current drawing' : 'Open ' + drawing.status}<ArrowUpRight size={16} aria-hidden="true" /></a>
        {canWrite && latest && drawing.status === 'draft' && <button className="btn primary" disabled={saving} onClick={() => void command('drawing.issue', { drawingId: drawing.id }, `Revision ${drawing.revision} is now current. The previous issue is in history.`)}><CheckCircle2 size={17} aria-hidden="true" />Mark revision {drawing.revision} current</button>}
        {role === 'foreman' && drawing.status === 'current' && (acknowledged ? <Badge tone="green">Acknowledged by you</Badge> : <button className="btn" disabled={saving} onClick={() => void command('drawing.acknowledge', { drawingId: drawing.id, revision: drawing.revision }, 'Current drawing acknowledged.')}>Acknowledge revision {drawing.revision}</button>)}
      </div>{canWrite && <DrawingNotes drawing={drawing} saving={saving} command={command} />}
    </div>;
  }
  return <>
    <div className="document-section-toolbar"><p>Use the <strong>Current</strong> issue for work. A newer draft does not replace it until reviewed and marked current.</p>{canWrite && <button className="btn primary" disabled={saving} onClick={() => openEditor()}><Upload size={18} aria-hidden="true" />Upload drawing / set</button>}</div>
    <div ref={editorRef} tabIndex={-1} className="document-editor-anchor">{editor && <DrawingEditor key={editor.previous?.id || 'new'} projectId={project.id} section={section} previous={editor.previous} saving={saving} command={command} onClose={() => setEditor(undefined)} />}</div>
    {!groups.length && !editor && <DocumentEmpty>No drawings have been added. {canWrite ? 'Upload a PDF or image to start the revision history.' : 'Current drawings will appear after they are issued.'}</DocumentEmpty>}
    <div className="document-records">{groups.map(group => { const latest = group[0], current = group.find(drawing => drawing.status === 'current'), draft = latest.status === 'draft' ? latest : undefined, featured = current || draft || latest, history = group.filter(drawing => drawing.id !== featured.id && drawing.id !== draft?.id); return <article className="document-record drawing-document-series" key={latest.discipline + latest.sheetCode}><header><div><h3>{latest.sheetCode}</h3><p>{latest.discipline}</p></div>{canWrite && <button className="btn small" disabled={saving} onClick={() => openEditor(latest)}><Plus size={16} aria-hidden="true" />Add revision</button>}</header>{!current && <p className="document-no-issue">No current drawing has been issued for this reference.</p>}{revision(featured, featured.id === latest.id)}{draft && draft.id !== featured.id && revision(draft, true)}{canWrite && !!history.length && <details className="document-revision-history"><summary><History size={17} aria-hidden="true" />Revision history · {history.length}</summary>{history.map(drawing => revision(drawing, drawing.id === latest.id))}</details>}</article>; })}</div>
  </>;
}

function DocumentEmpty({ children }: { children: ReactNode }) { return <div className="document-empty"><FolderOpen size={30} aria-hidden="true" /><p>{children}</p></div>; }

export function ProjectDocumentsPanel({ project, state, actor, role, online, saving, command, onBack }: { project: Project; state: SuiteState; actor: Actor; role: Role; online: boolean; saving: boolean; command: Save; onBack: () => void }) {
  const [selected, setSelected] = useState<DocumentSectionId | undefined>(() => typeof window === 'undefined' ? undefined : readDocumentSection(role));
  const [editor, setEditor] = useState<{ record?: ProjectDocument; initialNotes?: string }>(), headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { const pop = () => { setSelected(readDocumentSection(role)); setEditor(undefined); }; window.addEventListener('popstate', pop); return () => window.removeEventListener('popstate', pop); }, [role]);
  function choose(section?: DocumentSectionId) {
    const url = new URL(window.location.href);
    if (section) url.searchParams.set('docSection', section); else url.searchParams.delete('docSection');
    window.history.pushState(window.history.state, '', url.pathname + url.search);
    setSelected(section); setEditor(undefined); window.scrollTo(0, 0); requestAnimationFrame(() => headingRef.current?.focus());
  }
  if (!online) return <section className="panel project-documents-panel"><div className="document-empty"><FolderOpen size={30} aria-hidden="true" /><h2>Connect to open project documents</h2><p>An online connection is needed to check the current drawings and save attachments.</p><button className="btn" onClick={onBack}>Back to project</button></div></section>;
  const sections = documentSections.filter(section => canReadDocumentSection(role, section.id)), section = selected && sections.find(item => item.id === selected), designEnabled = enabled(state, project.id, 'design');
  const records = state.suite.projectDocuments.filter(record => record.projectId === project.id && record.section === selected).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const legacyBrief = selected === 'client-brief' ? state.suite.projectDetails[project.id]?.brief || '' : '';
  return <section className="panel project-documents-panel" aria-label="Project documents">
    <div className="document-panel-intro"><button className="text-button document-back" disabled={saving} onClick={() => section ? choose() : onBack()}><ArrowLeft size={17} aria-hidden="true" />{section ? 'All project documents' : 'Back to project'}</button><h2 ref={headingRef} tabIndex={-1}>{section?.label || 'Project documents'}</h2><p>{section ? section.hint : `The brief, site records, approvals and drawings for ${project.name}. Choose a section to add files or notes.`}</p></div>
    {!section ? <div className="document-section-grid">{sections.map(item => { const Icon = sectionIcons[item.id], drawing = isDrawingSection(item.id), disabled = drawing && !designEnabled, projectDrawings = state.suite.drawings.filter(row => row.projectId === project.id && drawingSection(row) === item.id), sectionRecords = state.suite.projectDocuments.filter(row => row.projectId === project.id && row.section === item.id), hasBrief = item.id === 'client-brief' && !!state.suite.projectDetails[project.id]?.brief, count = drawing ? projectDrawings.filter(row => row.status === 'current').length : sectionRecords.length || (hasBrief ? 1 : 0), files = sectionRecords.reduce((total, row) => total + row.files.length, 0); return <button key={item.id} className="document-section-button" disabled={disabled || saving} onClick={() => choose(item.id)}><span className="document-section-icon"><Icon size={21} aria-hidden="true" /></span><span><strong>{item.label}</strong><small>{disabled ? 'Drawings are disabled for this project' : drawing ? `${count} current · ${projectDrawings.filter(row => row.status === 'draft').length} drafts` : count ? `${count} ${count === 1 ? 'record' : 'records'}${files ? ` · ${files} ${files === 1 ? 'file' : 'files'}` : ''}` : 'Add files or notes'}</small></span><ChevronRight size={19} aria-hidden="true" /></button>; })}</div>
      : isDrawingSection(section.id) ? designEnabled ? <DrawingSection project={project} section={section.id as 'architectural' | 'structural' | 'mep'} state={state} role={role} actor={actor} saving={saving} command={command} /> : <DocumentEmpty>Drawings are disabled for this project.</DocumentEmpty>
        : <><div className="document-section-toolbar"><p>{section.id === 'boq' ? 'Keep BoQ documents and supporting notes together.' : section.id === 'nema' || section.id === 'nca' ? 'Keep the certificate and any supporting notes together.' : 'Attach files, type notes, or do both. You can add more than one record.'}</p><button className="btn primary" disabled={saving} onClick={() => setEditor({})}><Plus size={18} aria-hidden="true" />{section.id === 'client-brief' ? 'Add client brief' : 'Add record'}</button></div>
          {editor && <RecordEditor key={editor.record?.id || 'new'} projectId={project.id} section={section.id as RecordSectionId} record={editor.record} initialNotes={editor.initialNotes} saving={saving} command={command} onClose={() => setEditor(undefined)} />}
          {!records.length && !editor && !legacyBrief && <DocumentEmpty>No records yet. {section.id === 'client-brief' ? 'Add a typed brief, documents, images or a voice note.' : 'Add your first attachment or note.'}</DocumentEmpty>}
          {legacyBrief && !records.some(record => record.notes === legacyBrief) && <article className="document-record"><header><div><h3>Saved project brief</h3><p>Previously entered for this project</p></div><button className="btn small" disabled={saving} onClick={() => setEditor({ initialNotes: legacyBrief })}>Edit / add files</button></header><p className="document-notes">{legacyBrief}</p></article>}
          <div className="document-records">{records.map(record => <DocumentRecord key={record.id} record={record} saving={saving} onEdit={() => setEditor({ record })} />)}</div>
        </>}
  </section>;
}
