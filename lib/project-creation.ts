import type { SuiteState } from './suite-types';
import type { ProjectDetails } from './suite-types';
import { DomainError } from './domain';

// One intake record feeds the existing project contact and programme settings.
export function projectIntakeDetails(input: Record<string, unknown>, fallback: Partial<ProjectDetails> = {}) {
  const text = (key: keyof ProjectDetails, label: string, max: number) => {
    const value = String(input[key] ?? fallback[key] ?? '').trim();
    if (value.length > max) throw new DomainError(`${label} must be ${max} characters or fewer.`);
    return value;
  };
  const clientEmail = text('clientEmail', 'Client email', 120).toLowerCase();
  if (clientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) throw new DomainError('Enter a valid client email address.');
  const startDate = text('startDate', 'Start date', 10);
  if (startDate && (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !Number.isFinite(Date.parse(startDate + 'T12:00:00Z')) || new Date(startDate + 'T12:00:00Z').toISOString().slice(0, 10) !== startDate)) throw new DomainError('Choose a valid start date.');
  return { clientEmail, clientPhone: text('clientPhone', 'Client phone number', 50), clientGender: text('clientGender', 'Client gender', 80),
    clientManager: text('clientManager', 'Client manager', 120), contractType: text('contractType', 'Contract type', 160), startDate };
}

// Explicit reuse links a client across jobs. Equal names alone never merge people.
export function returningClients(state: SuiteState) {
  const groups = new Map<string, { projectId: string; name: string; projectName: string }>();
  for (const project of state.projects.filter(project => !project.demo && project.client.trim())
    .slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name))) {
    const key = project.clientSourceProjectId || project.id;
    if (!groups.has(key)) groups.set(key, { projectId: project.id, name: project.client.trim(), projectName: project.name });
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name) || a.projectName.localeCompare(b.projectName));
}

