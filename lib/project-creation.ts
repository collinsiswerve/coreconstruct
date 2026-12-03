import type { SuiteState } from './suite-types';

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

