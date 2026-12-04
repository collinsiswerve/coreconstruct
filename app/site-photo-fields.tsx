'use client';

import { useState } from 'react';
import { Field } from './ui';

export function SitePhotoFields({ stage, enforceGps }: { stage: string; enforceGps: boolean }) {
  const [source, setSource] = useState('browse');
  const [location, setLocation] = useState<Record<string, unknown>>({});
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState('Location has not been captured.');
  function capture() {
    if (!navigator.geolocation) { setMessage('Location is unavailable. Add a reason for office review.'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(position => {
      setLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracyMeters: position.coords.accuracy, capturedAt: new Date(position.timestamp).toISOString() });
      setMessage(`Location recorded · accuracy ${Math.round(position.coords.accuracy)} m. The office will review the evidence.`); setLocating(false);
    }, () => { setMessage('Location was not obtained. Add a reason for office review.'); setLocating(false); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
  }
  return <>
    <fieldset className="ultra-photo-source"><legend>Photo source</legend>
      <label className="checkbox"><input type="radio" name="photoSource" value="browse" checked={source === 'browse'} onChange={() => setSource('browse')} /><span>Browse existing photos</span></label>
      <label className="checkbox"><input type="radio" name="photoSource" value="camera" checked={source === 'camera'} onChange={() => setSource('camera')} /><span>Take a photo with the camera</span></label>
    </fieldset>
    <Field label={source === 'camera' ? 'Take site photo' : 'Choose site photo'} hint="One image, up to 8 MB. Saved for office review before client publication.">
      <input key={source} type="file" name="sitePhoto" accept="image/jpeg,image/png,image/webp" capture={source === 'camera' ? 'environment' : undefined} required />
    </Field>
    <Field label="Caption"><textarea name="caption" required rows={3} maxLength={500} /></Field>
    <Field label="Construction stage"><input name="stage" required defaultValue={stage} maxLength={80} /></Field>
    <input type="hidden" name="locationJson" value={JSON.stringify(location)} />
    <button type="button" className="btn" disabled={locating} onClick={capture}>{locating ? 'Obtaining location…' : 'Capture current location'}</button>
    <p className="form-note" role="status">{message}</p>
    <Field label="Location exception reason" hint="Explain missing, uncertain or outside-site GPS for office review.">
      <input name="exceptionReason" required={enforceGps && location.latitude === undefined} maxLength={240} />
    </Field>
  </>;
}
