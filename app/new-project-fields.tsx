'use client';

import { useState } from 'react';
import { returningClients } from '../lib/project-creation';
import type { SuiteState } from '../lib/suite-types';
import { Field } from './ui';

export function NewProjectFields({ state }: { state: SuiteState }) {
  const clients = returningClients(state);
  const [clientMode, setClientMode] = useState('new');
  const [clientName, setClientName] = useState('');
  const [existingClient, setExistingClient] = useState('');
  return <div className="new-project-fields">
    <p className="new-project-intro">Start with the basics. You can add the budget, contract, programme and team when you’re ready.</p>
    <Field label="Project name"><input name="name" required maxLength={100} placeholder="e.g. Ruiru family home" autoComplete="off" /></Field>
    <fieldset className="new-project-client-choice"><legend>Client</legend><div>
      <label><input type="radio" name="clientMode" value="new" checked={clientMode === 'new'} onChange={() => setClientMode('new')} /><span>New client</span></label>
      <label><input type="radio" name="clientMode" value="existing" checked={clientMode === 'existing'} disabled={!clients.length} onChange={() => setClientMode('existing')} /><span>Existing client</span></label>
    </div></fieldset>
    {clientMode === 'new' ? <Field label="Client name"><input name="client" required maxLength={100} autoComplete="name" value={clientName} onChange={event => setClientName(event.target.value)} placeholder="Person or company name" /></Field>
      : <Field label="Choose client" hint="Saved contact details will be reused. This project starts with its own records."><select name="existingClientProjectId" required value={existingClient} onChange={event => setExistingClient(event.target.value)}><option value="">Select a client</option>{clients.map(client => <option key={client.projectId} value={client.projectId}>{client.name} · {client.projectName}</option>)}</select></Field>}
    {!clients.length && <p className="new-project-hint">Clients from your saved projects will appear here next time.</p>}
    <Field label="Location (optional)"><input name="location" maxLength={120} placeholder="Town or area" autoComplete="address-level2" /></Field>
  </div>;
}
