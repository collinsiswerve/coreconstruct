'use client';

import { useState } from 'react';
import { Building2, Plus, Search } from 'lucide-react';
import { kes, projectHasBudget, type Project } from '../lib/domain';

export function ProjectsPanel({ projects, sampleWorkspace = false, online = true, onCreate, onOpen }: {
  projects: Project[]; sampleWorkspace?: boolean; online?: boolean; onCreate: () => void; onOpen: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [samples, setSamples] = useState(false);
  const scoped = projects.filter(project => sampleWorkspace || !!project.demo === samples);
  const shown = scoped.filter(project => (!query || [project.name, project.client, project.location].join(' ').toLowerCase().includes(query.toLowerCase()))
    && (filter === 'all' || filter === 'complete' && project.progress === 100 || filter === 'planning' && project.stage === 'Planning' || filter === 'active' && project.stage !== 'Planning' && project.progress < 100))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name));
  return <section className="projects-panel" aria-label="Your projects">
    {!sampleWorkspace && projects.some(project => project.demo) && <div className="project-source-choice" role="group" aria-label="Project data source"><button type="button" aria-pressed={!samples} onClick={() => setSamples(false)}>Live projects</button><button type="button" aria-pressed={samples} onClick={() => setSamples(true)}>Sample projects</button></div>}
    {(samples || sampleWorkspace) && <p className="notice subtle">Fictional sample workspace. These records are separate from your firm’s live projects.</p>}
    {scoped.length ? <>
      <label className="project-search"><Search size={18} aria-hidden="true" /><span className="sr-only">Search projects or clients</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search projects or clients" /></label>
      <div className="project-list-filters" role="group" aria-label="Filter projects">{[['all', 'All projects'], ['planning', 'Planning'], ['active', 'Active'], ['complete', 'Complete']].map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div>
      <p className="project-list-count" role="status">{shown.length} of {scoped.length} projects</p>
      <div className="project-directory">{shown.map(project => <article key={project.id} className="project-directory-card">
        <div className="project-directory-top"><Building2 size={21} aria-hidden="true" /><span>{project.status || (project.progress === 100 ? 'Complete' : project.stage)}</span></div>
        <h2><button type="button" onClick={() => onOpen(project.id)}>{project.name}</button></h2><p className="project-directory-client">{project.client || 'Client not added'}</p>{project.phase && <p>{project.phase}</p>}<p>{project.location || 'Location not added'}</p>
        <div className="project-directory-progress"><progress max="100" value={project.progress} aria-label={project.name + ' reported progress'} /><span>{project.progress}%</span></div>
        <dl><div><dt>Cost budget</dt><dd>{!online ? 'Connect to view' : projectHasBudget(project) ? kes(project.budgetCents) : 'Not set'}</dd></div><div><dt>Contract</dt><dd>{!online ? 'Connect to view' : project.contractCents ? kes(project.contractCents) : 'Not set'}</dd></div></dl>
      </article>)}</div>
      {!shown.length && <div className="projects-empty"><h2>No matching projects</h2><p>Try another client name or filter.</p><button type="button" className="btn" onClick={() => { setQuery(''); setFilter('all'); }}>Show all projects</button></div>}
    </> : <div className="projects-empty"><Building2 size={32} aria-hidden="true" /><h2>{samples ? 'No sample projects' : 'Start your first project'}</h2><p>{samples ? 'Return to live projects to add your next job.' : 'A new client or a new job for a returning client starts here. Add the details you know now.'}</p>{!samples && <button type="button" className="btn primary" disabled={!online} onClick={onCreate}><Plus size={18} aria-hidden="true" />New project</button>}</div>}
  </section>;
}
