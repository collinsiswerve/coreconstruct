'use client';

import { useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';

export function FieldInformation({ id, label, hint, children }: { id: string; label: string; hint: string; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  return <div className="project-detail-field">
    <div className="project-detail-label"><label htmlFor={id}>{label}</label><button type="button" className="field-information" aria-label={'About ' + label.toLowerCase()} aria-expanded={expanded} aria-controls={id + '-hint'} onClick={() => setExpanded(value => !value)}><Info size={18} aria-hidden="true" /></button></div>
    <p className="project-detail-hint" id={id + '-hint'} hidden={!expanded}>{hint}</p>
    {children}
  </div>;
}
