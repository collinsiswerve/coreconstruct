'use client';

import { useEffect, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { fullDate } from '../lib/display';
import { dashboardRange, type DashboardRange } from '../lib/site-dashboard';

export function DashboardRangePicker({ range, onApply }: { range: DashboardRange; onApply: (range: DashboardRange) => void }) {
  const [start, setStart] = useState(range.start);
  const [end, setEnd] = useState(range.end);
  const [error, setError] = useState('');
  const details = useRef<HTMLDetailsElement>(null);
  const problem = useRef<HTMLParagraphElement>(null);
  useEffect(() => { setStart(range.start); setEnd(range.end); setError(''); }, [range.start, range.end]);
  return <details className="ultra-range-picker" ref={details} onKeyDown={event => {
    if (event.key === 'Escape' && details.current?.open) {
      event.preventDefault(); details.current.open = false; details.current.querySelector('summary')?.focus();
    }
  }}>
    <summary><CalendarDays size={18} aria-hidden="true" /><span>{fullDate(range.start)} – {fullDate(range.end)}</span></summary>
    <form onSubmit={event => {
      event.preventDefault();
      try {
        const values = new FormData(event.currentTarget);
        onApply(dashboardRange(String(values.get('start') || ''), String(values.get('end') || ''))); setError('');
        if (details.current) { details.current.open = false; details.current.querySelector('summary')?.focus(); }
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Check the selected dates.');
        requestAnimationFrame(() => problem.current?.focus());
      }
    }}>
      <p>Chart date range · project time zone: Africa/Nairobi</p>
      <div className="form-grid">
        <label className="field"><span>Start date</span><input name="start" type="date" required value={start} onChange={event => setStart(event.target.value)} /></label>
        <label className="field"><span>End date</span><input name="end" type="date" required value={end} onChange={event => setEnd(event.target.value)} /></label>
      </div>
      <p>Up to one year. Project totals below remain the latest available totals.</p>
      {error && <p className="notice error" role="alert" tabIndex={-1} ref={problem}>{error}</p>}
      <div className="row-actions"><button className="btn primary" type="submit">Apply dates</button>
        <button className="btn" type="button" onClick={() => {
          setStart(range.start); setEnd(range.end); setError('');
          if (details.current) { details.current.open = false; details.current.querySelector('summary')?.focus(); }
        }}>Cancel</button></div>
    </form>
  </details>;
}
