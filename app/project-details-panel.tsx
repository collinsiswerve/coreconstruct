'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { LocateFixed, MapPin } from 'lucide-react';
import type { Project } from '../lib/domain';
import { parseProjectLocation, parseProjectPin, type ProjectPin } from '../lib/project-location';
import type { ProjectDetails } from '../lib/suite-types';
import { FieldInformation } from './field-information';
import { ProjectPinMap } from './project-pin-map';

export function ProjectDetailsPanel({ project, details, online, saving, error, command, onBack }: {
  project: Project; details: ProjectDetails; online: boolean; saving: boolean; error: string;
  command: (type: string, payload: Record<string, unknown>, message?: string) => Promise<boolean>; onBack: () => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState({ county: details.county || '', location: project.location || '', architecturalStyle: details.architecturalStyle || '', builtUpAreaSqm: details.builtUpAreaSqm === undefined ? '' : String(details.builtUpAreaSqm), projectNature: details.projectNature || '' });
  const [latitude, setLatitude] = useState(details.latitude === undefined ? '' : String(details.latitude));
  const [longitude, setLongitude] = useState(details.longitude === undefined ? '' : String(details.longitude));
  const [dirty, setDirty] = useState(false), [message, setMessage] = useState(''), [localError, setLocalError] = useState('');
  const [locating, setLocating] = useState(false), [locationMessage, setLocationMessage] = useState(''), [accuracy, setAccuracy] = useState<number>();
  const mounted = useRef(true), errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const errorText = localError || error;
  useEffect(() => { if (errorText) errorRef.current?.focus(); }, [errorText]);
  const disabled = !online || saving;
  let pin: ProjectPin | undefined;
  try { pin = parseProjectPin(latitude, longitude); } catch { /* Keep incomplete coordinate edits until validation on save. */ }
  const changed = () => { setDirty(true); setMessage(''); setLocalError(''); };
  function update(key: keyof typeof draft, value: string) { setDraft(current => ({ ...current, [key]: value })); changed(); }
  function setPin(value: ProjectPin) { setLatitude(value.latitude.toFixed(6)); setLongitude(value.longitude.toFixed(6)); setAccuracy(undefined); setLocationMessage(''); changed(); }
  function locate() {
    if (!navigator.geolocation) { setLocationMessage('Current location is unavailable. Tap the map or enter coordinates instead.'); return; }
    setLocating(true); setLocationMessage('Finding your current location…');
    navigator.geolocation.getCurrentPosition(position => {
      if (!mounted.current) return;
      setPin({ latitude: position.coords.latitude, longitude: position.coords.longitude });
      setAccuracy(position.coords.accuracy); setLocating(false);
      setLocationMessage('Current location added. Check that the pin is on the project site.');
    }, issue => {
      if (!mounted.current) return;
      setLocating(false); setLocationMessage(issue.code === 1 ? 'Location access was not allowed. Tap the map or enter coordinates instead.' : 'Your current location could not be found. Tap the map or enter coordinates instead.');
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (disabled) return;
    setLocalError(''); setMessage('');
    const payload = { projectId: project.id, ...draft, latitude, longitude };
    try {
      const parsed = parseProjectLocation(payload, details, project.location);
      if (await command('project.details.update', payload, 'Project details saved.')) {
        setDraft({ county: parsed.details.county, location: parsed.location, architecturalStyle: parsed.details.architecturalStyle, builtUpAreaSqm: parsed.details.builtUpAreaSqm === undefined ? '' : String(parsed.details.builtUpAreaSqm), projectNature: parsed.details.projectNature });
        setDirty(false); setMessage('Project details saved.');
      }
    } catch (issue) { setLocalError(issue instanceof Error ? issue.message : 'Check the project details and try again.'); }
  }
  return <section className="panel project-details-panel" aria-label="Project location and design details">
    <form onSubmit={event => void submit(event)}>
      <p className="project-details-intro">Add the location and design information for <strong>{project.name}</strong>. Tap an information button for help with a field.</p>
      {!online && <p className="notice subtle">Connect to update project details.</p>}
      {errorText && <div className="notice error" role="alert" ref={errorRef} tabIndex={-1}>{errorText}</div>}
      <fieldset className="project-details-fields" disabled={disabled}>
        <FieldInformation id={id + '-county'} label="County" hint="Enter the county where the project site is located, for example Kiambu, Nairobi or Kajiado.">
          <input id={id + '-county'} aria-describedby={id + '-county-hint'} name="county" value={draft.county} onChange={event => update('county', event.target.value)} maxLength={80} placeholder="e.g. Kiambu" autoComplete="address-level1" />
        </FieldInformation>
        <FieldInformation id={id + '-location'} label="Exact location" hint="Enter the town, estate, road or plot reference. Set the site’s exact map pin below by tapping the map, moving the pin or entering coordinates. Use current location only when you are on site.">
          <input id={id + '-location'} aria-describedby={id + '-location-hint'} name="location" value={draft.location} onChange={event => update('location', event.target.value)} maxLength={240} placeholder="Town, estate, road or plot reference" autoComplete="street-address" />
          <div className="project-pin-editor">
            <p className="project-pin-status"><MapPin size={18} aria-hidden="true" />{pin ? 'Site pin selected' : 'Site pin not set'}</p>
            <p className="project-map-instruction">Tap the site on the map to place a pin. Drag the pin to adjust it.</p>
            {online ? <ProjectPinMap pin={pin} disabled={disabled} onChange={setPin} /> : <p className="muted">The map is available when connected.</p>}
            <div className="project-pin-actions"><button type="button" className="btn" disabled={locating || disabled} onClick={locate}><LocateFixed size={18} aria-hidden="true" />{locating ? 'Finding location…' : 'Use my current location'}</button><button type="button" className="btn" disabled={disabled || (!latitude && !longitude)} onClick={() => { setLatitude(''); setLongitude(''); setAccuracy(undefined); setLocationMessage(''); changed(); }}>Clear pin</button></div>
            {locationMessage && <p className="project-detail-hint" role="status">{locationMessage}</p>}
            {accuracy !== undefined && <p className="project-map-instruction">Device accuracy: approximately ±{Math.round(accuracy)} metres.</p>}
            <div className="project-coordinates"><label htmlFor={id + '-latitude'}>Latitude<input id={id + '-latitude'} name="latitude" type="number" inputMode="decimal" min="-90" max="90" step="any" value={latitude} onChange={event => { setLatitude(event.target.value); setAccuracy(undefined); changed(); }} placeholder="e.g. -1.292100" /></label><label htmlFor={id + '-longitude'}>Longitude<input id={id + '-longitude'} name="longitude" type="number" inputMode="decimal" min="-180" max="180" step="any" value={longitude} onChange={event => { setLongitude(event.target.value); setAccuracy(undefined); changed(); }} placeholder="e.g. 36.821900" /></label></div>
            {pin && <a className="text-button project-pin-link" href={'https://www.openstreetmap.org/?mlat=' + pin.latitude + '&mlon=' + pin.longitude + '#map=18/' + pin.latitude + '/' + pin.longitude} target="_blank" rel="noopener noreferrer">Open this pin in Maps</a>}
          </div>
        </FieldInformation>
        <FieldInformation id={id + '-style'} label="Architectural style" hint="Describe the design style, for example contemporary, modern, traditional or Swahili. You can enter your own description.">
          <input id={id + '-style'} aria-describedby={id + '-style-hint'} name="architecturalStyle" list={id + '-styles'} value={draft.architecturalStyle} onChange={event => update('architecturalStyle', event.target.value)} maxLength={120} placeholder="Choose or type an architectural style" autoComplete="off" />
          <datalist id={id + '-styles'}>{['Contemporary', 'Modern', 'Minimalist', 'Traditional', 'Swahili', 'Tropical modern', 'Industrial'].map(value => <option value={value} key={value} />)}</datalist>
        </FieldInformation>
        <FieldInformation id={id + '-area'} label="Total built-up area (m²)" hint="Enter the combined floor area of the buildings and floors in this project, in square metres. This is the building area, rather than the plot size. Leave it blank if it is not yet known.">
          <input id={id + '-area'} aria-describedby={id + '-area-hint'} name="builtUpAreaSqm" type="number" inputMode="decimal" min="0.01" max="100000000" step="0.01" value={draft.builtUpAreaSqm} onChange={event => update('builtUpAreaSqm', event.target.value)} placeholder="e.g. 250.00" />
        </FieldInformation>
        <FieldInformation id={id + '-nature'} label="Nature of project" hint="Enter what is being designed or built, for example a maisonette, bungalow, apartment building, commercial building or mixed-use project. Custom descriptions are welcome.">
          <input id={id + '-nature'} aria-describedby={id + '-nature-hint'} name="projectNature" list={id + '-natures'} value={draft.projectNature} onChange={event => update('projectNature', event.target.value)} maxLength={120} placeholder="Choose or type the nature of project" autoComplete="off" />
          <datalist id={id + '-natures'}>{['Maisonette', 'Bungalow', 'Apartment building', 'Commercial', 'Mixed-use', 'Industrial', 'Institutional', 'Renovation'].map(value => <option value={value} key={value} />)}</datalist>
        </FieldInformation>
      </fieldset>
      <div className="project-details-footer"><p role="status">{message || (dirty ? 'Unsaved changes' : 'Changes apply to this project.')}</p><div><button type="button" className="btn" onClick={onBack} disabled={saving}>Back to project</button><button type="submit" className="btn primary" disabled={disabled || locating}>{saving ? 'Saving…' : 'Save project details'}</button></div></div>
    </form>
  </section>;
}
