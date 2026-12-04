'use client';

import { useId } from 'react';
import type { Project } from '../lib/domain';
import type { ProjectDetails } from '../lib/suite-types';
import { Field } from './ui';

export function NewProjectFields({ project, details }: { project?: Project; details?: ProjectDetails }) {
  const id = useId();
  return <div className="new-project-fields">
    <p className="new-project-intro">Add your project and client details. Project and client names are required; you can complete the other details when ready.</p>
    <input type="hidden" name="clientMode" value="new" /><input type="hidden" name="intakeProfile" value="1" />
    <Field label="Project name"><input name="name" defaultValue={project?.name} required maxLength={100} placeholder="e.g. Ruiru family home" autoComplete="off" /></Field>
    <Field label="Client name"><input name="client" defaultValue={project?.client} required={!project || project.status !== undefined} maxLength={100} autoComplete="section-client name" placeholder="Person or company name" /></Field>
    <Field label="Client phone number"><input name="clientPhone" defaultValue={details?.clientPhone} type="tel" maxLength={50} autoComplete="section-client tel" placeholder="e.g. +254 700 000 000" /></Field>
    <Field label="Client email"><input name="clientEmail" defaultValue={details?.clientEmail} type="email" maxLength={120} autoComplete="section-client email" autoCapitalize="none" spellCheck={false} placeholder="e.g. client@example.com" /></Field>
    <Field label="Client gender"><select aria-label="Client gender" name="clientGender" defaultValue={details?.clientGender || ''}><option value="">Not specified</option>{['Female', 'Male', 'Non-binary', 'Other', 'Prefer not to say', 'Not applicable'].map(value => <option key={value} value={value}>{value}</option>)}</select></Field>
    <Field label="Project status"><input name="status" defaultValue={project?.status} list={id + '-status'} maxLength={80} placeholder="Choose or type a status" autoComplete="off" /></Field>
    <datalist id={id + '-status'}>{['Planned', 'In progress', 'On hold', 'Stalled', 'Completed', 'Cancelled'].map(value => <option key={value} value={value} />)}</datalist>
    <Field label="Client manager"><input name="clientManager" defaultValue={details?.clientManager} maxLength={120} autoComplete="off" placeholder="Person responsible for the client" /></Field>
    <Field label="Project phase"><input name="phase" defaultValue={project?.phase} list={id + '-phase'} maxLength={100} placeholder="Choose or type a phase" autoComplete="off" /></Field>
    <datalist id={id + '-phase'}>{['Design phase', 'Approvals', 'Construction', 'Completed'].map(value => <option key={value} value={value} />)}</datalist>
    <Field label="Contract type"><input name="contractType" defaultValue={details?.contractType} list={id + '-contract'} maxLength={160} placeholder="Choose or type a contract type" autoComplete="off" /></Field>
    <datalist id={id + '-contract'}>{['Architectural design', 'Construction supervision', 'Design and build', 'Construction only', 'Consultancy'].map(value => <option key={value} value={value} />)}</datalist>
    <Field label="Start date"><input name="startDate" defaultValue={details?.startDate} type="date" /></Field>
  </div>;
}
