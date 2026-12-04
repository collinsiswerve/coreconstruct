'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, Building2, Calculator, HardHat, Ruler, UsersRound } from 'lucide-react';
import type { Project } from '../lib/domain';
import { fullDate } from '../lib/display';
import { consultantSections, emptyConsultant, parseConsultant, type ConsultantDiscipline, type ConsultantFields } from '../lib/project-team';
import type { ConsultantRecord, ProjectConsultants } from '../lib/suite-types';
import { FieldInformation } from './field-information';
import { Badge } from './ui';

type Save = (type: string, payload: Record<string, unknown>, message?: string) => Promise<boolean>;
const icons = { architect: Ruler, engineer: Building2, qs: Calculator };
const formValues = (record: ConsultantFields = emptyConsultant()) => ({ name: record.name, progressPercent: record.progressPercent === undefined ? '' : String(record.progressPercent), progress: record.progress, startDate: record.startDate, targetDate: record.targetDate, timeline: record.timeline, warning: record.warning, notes: record.notes });
function readTeamSection() {
  const value = new URLSearchParams(window.location.search).get('teamRole');
  return consultantSections.some(section => section.id === value) ? value as ConsultantDiscipline : undefined;
}

function ConsultantEditor({ projectId, discipline, record, online, saving, error, command, onBack }: {
  projectId: string; discipline: ConsultantDiscipline; record?: ConsultantRecord; online: boolean; saving: boolean; error: string; command: Save; onBack: () => void;
}) {
  const id = useId(), label = consultantSections.find(section => section.id === discipline)!.label;
  const [draft, setDraft] = useState(() => formValues(record)), [version, setVersion] = useState(record?.version || 0);
  const [dirty, setDirty] = useState(false), [message, setMessage] = useState(''), [localError, setLocalError] = useState(''), [resolvedError, setResolvedError] = useState('');
  const errorRef = useRef<HTMLDivElement>(null), errorText = localError || (error === resolvedError ? '' : error), disabled = saving || !online;
  const changedElsewhere = (record?.version || 0) > version;
  useEffect(() => { if (errorText) errorRef.current?.focus(); }, [errorText]);
  function update(key: keyof typeof draft, value: string) { setDraft(current => ({ ...current, [key]: value })); setDirty(true); setMessage(''); setLocalError(''); }
  function loadLatest() { setDraft(formValues(record)); setVersion(record?.version || 0); setDirty(false); setLocalError(''); setResolvedError(error); setMessage('Latest saved record loaded.'); }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (disabled) return;
    setLocalError(''); setMessage(''); setResolvedError('');
    try {
      const parsed = parseConsultant(draft);
      if (await command('project.team.update', { projectId, discipline, expectedVersion: version, ...draft }, `${label} details saved.`)) {
        setDraft(formValues(parsed)); setVersion(value => value + 1); setDirty(false); setMessage(`${label} details saved.`);
      }
    } catch (issue) { setLocalError(issue instanceof Error ? issue.message : 'Check these details before saving.'); }
  }
  return <form className="consultant-editor" onSubmit={event => void submit(event)} aria-label={label + ' details'}>
    {!online && <p className="notice subtle">Connect to update project team records.</p>}
    {errorText && <div className="notice error" role="alert" tabIndex={-1} ref={errorRef}>{errorText}</div>}
    {changedElsewhere && <div className="notice subtle consultant-conflict"><p>A newer record is available. Your edits are still here. Load the latest saved record before editing again.</p><button type="button" className="btn" disabled={disabled} onClick={loadLatest}>Load latest saved record</button></div>}
    {record && <p className="consultant-saved-at">Last saved {fullDate(record.updatedAt)} · {record.updatedBy}</p>}
    <fieldset className="consultant-fields" disabled={disabled}>
      <section className="consultant-field-group">
        <FieldInformation id={id + '-name'} label={label + ' name'} hint={'Enter the person or firm responsible for ' + (discipline === 'architect' ? 'architectural work' : discipline === 'engineer' ? 'engineering work' : 'quantity surveying') + ' on this project.'}>
          <input id={id + '-name'} name="consultantName" maxLength={160} value={draft.name} onChange={event => update('name', event.target.value)} placeholder="Person or firm name" autoComplete="off" aria-describedby={id + '-name-hint'} />
        </FieldInformation>
      </section>
      <section className="consultant-field-group">
        <FieldInformation id={id + '-progress'} label={label + ' progress'} hint={'Record how far the ' + label + '’s agreed work has progressed. Leave the percentage blank if it is not yet known. Use the update to explain completed work, current tasks or what is still outstanding.'}>
          <div className="consultant-percent"><input id={id + '-progress'} name="progressPercent" type="number" inputMode="decimal" min="0" max="100" step="0.1" value={draft.progressPercent} onChange={event => update('progressPercent', event.target.value)} placeholder="Not reported" aria-describedby={id + '-progress-hint'} /><span aria-hidden="true">%</span></div>
          <label className="consultant-subfield" htmlFor={id + '-progress-note'}>Progress update<textarea id={id + '-progress-note'} rows={3} maxLength={4000} value={draft.progress} onChange={event => update('progress', event.target.value)} placeholder="Completed work, current tasks and what comes next…" /></label>
        </FieldInformation>
      </section>
      <section className="consultant-field-group">
        <FieldInformation id={id + '-timeline'} label={label + ' timeline'} hint={'Add the agreed dates and milestones for the ' + label + '’s work. Dates are optional. These details describe this person’s assignment; they do not change the overall project programme.'}>
          <textarea id={id + '-timeline'} name="timeline" rows={3} maxLength={4000} value={draft.timeline} onChange={event => update('timeline', event.target.value)} placeholder="Milestones, deliverables or agreed duration…" aria-describedby={id + '-timeline-hint'} />
          <div className="consultant-date-fields"><label htmlFor={id + '-start'}>Start date<input id={id + '-start'} type="date" value={draft.startDate} onChange={event => update('startDate', event.target.value)} /></label><label htmlFor={id + '-target'}>Target date<input id={id + '-target'} type="date" min={draft.startDate || undefined} value={draft.targetDate} onChange={event => update('targetDate', event.target.value)} /></label></div>
        </FieldInformation>
      </section>
      <section className="consultant-field-group">
        <FieldInformation id={id + '-warning'} label={label + ' warning'} hint="Highlight a delay, missing information, coordination concern or another matter that needs attention. A saved warning is highlighted on the team overview. Clear the text when the matter is resolved.">
          <textarea id={id + '-warning'} name="warning" rows={3} maxLength={4000} value={draft.warning} onChange={event => update('warning', event.target.value)} placeholder="Anything that needs attention…" aria-describedby={id + '-warning-hint'} />
        </FieldInformation>
      </section>
      <section className="consultant-field-group">
        <FieldInformation id={id + '-notes'} label={label + ' notes'} hint="Keep meeting points, responsibilities, decisions and other useful context for this project team member here.">
          <textarea id={id + '-notes'} name="notes" rows={5} maxLength={6000} value={draft.notes} onChange={event => update('notes', event.target.value)} placeholder="Additional notes and decisions…" aria-describedby={id + '-notes-hint'} />
        </FieldInformation>
      </section>
    </fieldset>
    <footer className="consultant-form-footer"><p role="status">{message || (dirty ? 'Unsaved changes' : record ? 'Saved for this project.' : 'Add the details you know. You can complete the rest later.')}</p><div><button type="button" className="btn" disabled={saving} onClick={onBack}>Back to project team</button><button type="submit" className="btn primary" disabled={disabled || !dirty || changedElsewhere}>{saving ? 'Saving…' : 'Save ' + label + ' details'}</button></div></footer>
  </form>;
}

export function ProjectTeamPanel({ project, team, online, saving, error, command, onBack }: {
  project: Project; team: ProjectConsultants; online: boolean; saving: boolean; error: string; command: Save; onBack: () => void;
}) {
  const [selected, setSelected] = useState<ConsultantDiscipline | undefined>(() => typeof window === 'undefined' ? undefined : readTeamSection());
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { const pop = () => setSelected(readTeamSection()); window.addEventListener('popstate', pop); return () => window.removeEventListener('popstate', pop); }, []);
  function choose(value?: ConsultantDiscipline) {
    const url = new URL(window.location.href);
    if (value) url.searchParams.set('teamRole', value); else url.searchParams.delete('teamRole');
    window.history.pushState(window.history.state, '', url.pathname + url.search);
    setSelected(value); window.scrollTo(0, 0); requestAnimationFrame(() => heading.current?.focus());
  }
  const section = consultantSections.find(section => section.id === selected), record = selected ? team[selected] : undefined;
  return <section className="panel project-team-panel" aria-label="Project team">
    <header className="project-team-intro"><button className="text-button" disabled={saving} onClick={() => section ? choose() : onBack()}>{section ? 'All project team' : 'Back to project'}</button><h2 ref={heading} tabIndex={-1}>{section?.label || 'Project team'}</h2><p>{section ? `Name, progress, timeline, warning and notes for the ${section.label} on ${project.name}.` : `The people responsible for ${project.name}. Choose a role to add or review its details.`}</p></header>
    {!online && !section && <p className="notice subtle project-team-notice">Connect to open and update project team records.</p>}
    {section ? <ConsultantEditor key={section.id} projectId={project.id} discipline={section.id} record={record} online={online} saving={saving} error={error} command={command} onBack={() => choose()} />
      : <div className="project-team-grid">{consultantSections.map(section => {
        const person = team[section.id], Icon = icons[section.id];
        return <button className="consultant-card" key={section.id} disabled={saving || !online} onClick={() => choose(section.id)}>
          <span className="consultant-card-heading"><span className="consultant-role-icon"><Icon size={22} aria-hidden="true" /></span><strong>{section.label}</strong></span>
          <span className="consultant-name">{person?.name || 'Name not added'}</span>
          <span className="consultant-card-description">{section.description}</span>
          <span className="consultant-progress-summary"><span>Progress</span><strong>{person?.progressPercent === undefined ? 'Not reported' : person.progressPercent + '%'}</strong></span>
          {person?.progressPercent !== undefined && <progress aria-label={section.label + ' progress'} max={100} value={person.progressPercent} />}
          <span className="consultant-target">{person?.targetDate ? 'Target ' + fullDate(person.targetDate) : person?.timeline ? 'Timeline recorded' : 'Timeline not set'}</span>
          {person?.warning ? <span className="consultant-warning-summary"><Badge tone="amber"><AlertTriangle size={15} aria-hidden="true" />Warning recorded</Badge><span>{person.warning}</span></span> : <span className="consultant-warning-empty">{person ? 'No warning recorded' : 'No update yet'}</span>}
          <span className="consultant-open">Open {section.label} details</span>
        </button>;
      })}<button className="consultant-card consultant-placeholder" disabled><span className="consultant-card-heading"><span className="consultant-role-icon"><HardHat size={22} aria-hidden="true" /></span><strong>Foreman / Builder</strong></span><span className="consultant-name">Details to follow</span><span className="consultant-card-description">Foreman and builder records will be added here.</span><span className="consultant-placeholder-status"><UsersRound size={17} aria-hidden="true" />Not configured</span></button></div>}
  </section>;
}
