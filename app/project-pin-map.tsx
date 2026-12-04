'use client';

import { useEffect, useRef, useState } from 'react';
import type * as Leaflet from 'leaflet';
import type { ProjectPin } from '../lib/project-location';

export function ProjectPinMap({ pin, disabled = false, onChange }: { pin?: ProjectPin; disabled?: boolean; onChange: (pin: ProjectPin) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null), marker = useRef<Leaflet.Marker | null>(null), library = useRef<typeof Leaflet | null>(null);
  const initialPin = useRef(pin), latest = useRef({ onChange, disabled }); latest.current = { onChange, disabled };
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
  useEffect(() => {
    let disposed = false;
    let resize: ResizeObserver | undefined;
    void import('leaflet').then(L => {
      if (disposed || !host.current) return;
      library.current = L;
      const initial = initialPin.current;
      const instance = L.map(host.current, { scrollWheelZoom: false, zoomAnimation: false, markerZoomAnimation: false, fadeAnimation: false })
        .setView(initial ? [initial.latitude, initial.longitude] : [-0.5, 37.7], initial ? 16 : 6);
      map.current = instance;
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        referrerPolicy: 'strict-origin-when-cross-origin',
      }).on('tileerror', () => { if (!disposed) setFailed(true); }).addTo(instance);
      instance.on('click', (event: Leaflet.LeafletMouseEvent) => {
        if (!latest.current.disabled) latest.current.onChange({ latitude: event.latlng.lat, longitude: event.latlng.wrap().lng });
      });
      resize = new ResizeObserver(() => instance.invalidateSize({ pan: false }));
      resize.observe(host.current);
      setReady(true);
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => { disposed = true; resize?.disconnect(); map.current?.remove(); map.current = null; marker.current = null; library.current = null; };
  }, []);
  useEffect(() => {
    const instance = map.current, L = library.current;
    if (!ready || !instance || !L) return;
    if (!pin) { marker.current?.remove(); marker.current = null; return; }
    const coordinates: Leaflet.LatLngTuple = [pin.latitude, pin.longitude];
    if (!marker.current) {
      const icon = L.divIcon({ className: 'project-map-pin', iconSize: [36, 44], iconAnchor: [18, 43],
        html: '<svg viewBox="0 0 36 44" width="36" height="44" aria-hidden="true"><path d="M18 1C8.6 1 1 8.6 1 18c0 12 17 25 17 25s17-13 17-25C35 8.6 27.4 1 18 1Z" fill="#007aff" stroke="white" stroke-width="2"/><circle cx="18" cy="18" r="6" fill="white"/></svg>' });
      marker.current = L.marker(coordinates, { icon, draggable: !disabled, alt: 'Project location pin', title: 'Project location pin. Drag to adjust.', keyboard: true }).addTo(instance);
      marker.current.on('dragend', () => {
        const position = marker.current?.getLatLng();
        if (position && !latest.current.disabled) latest.current.onChange({ latitude: position.lat, longitude: position.wrap().lng });
      });
    } else marker.current.setLatLng(coordinates);
    if (disabled) marker.current.dragging?.disable(); else marker.current.dragging?.enable();
    if (!instance.getBounds().contains(coordinates) || instance.getZoom() < 14) instance.setView(coordinates, 16);
  }, [pin?.latitude, pin?.longitude, disabled, ready]);
  return <div className="project-map-wrap"><div ref={host} className="project-location-map" role="region" tabIndex={0} aria-label="Project location map. Tap to place a pin. Arrow keys move the map; Enter places a pin at its centre. Coordinate fields are available below." onKeyDown={event => {
      if (event.key === 'Enter' && event.target === event.currentTarget) {
        event.preventDefault();
        const centre = map.current?.getCenter();
        if (centre && !disabled) onChange({ latitude: centre.lat, longitude: centre.wrap().lng });
      }
    }} />
    {!ready && !failed && <p className="project-map-message" role="status">Opening map…</p>}
    {failed && <p className="project-map-message" role="status">The map could not fully load. You can still enter the pin’s latitude and longitude below.</p>}
  </div>;
}
