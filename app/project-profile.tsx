import type { Project } from '../lib/domain';
import { fullDate } from '../lib/display';
import type { ProjectDetails } from '../lib/suite-types';

export function ProjectProfile({ project, details, onEdit, disabled }: {
  project: Project; details?: ProjectDetails; onEdit: () => void; disabled?: boolean;
}) {
  const fields = [
    ['Project name', project.name], ['Client name', project.client],
    ['Client phone number', details?.clientPhone], ['Client email', details?.clientEmail],
    ['Client gender', details?.clientGender], ['Project status', project.status],
    ['Client manager', details?.clientManager], ['Project phase', project.phase],
    ['Contract type', details?.contractType], ['Start date', details?.startDate ? fullDate(details.startDate) : ''],
  ];
  return <section className="panel project-profile" aria-label="Saved project details">
    <div className="panel-heading"><div><h2>Project details</h2><p>Your saved project and client information.</p></div><button className="btn" disabled={disabled} onClick={onEdit}>Edit details</button></div>
    <dl>{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Not added'}</dd></div>)}</dl>
  </section>;
}
