import { DomainError } from './domain';
import type { ProjectDetails } from './suite-types';

export type ProjectPin = { latitude: number; longitude: number };

export function parseProjectPin(latitude: unknown, longitude: unknown): ProjectPin | undefined {
  const lat = String(latitude ?? '').trim(), lng = String(longitude ?? '').trim();
  if (!lat && !lng) return undefined;
  if (!lat || !lng) throw new DomainError('Enter both latitude and longitude, or clear both to remove the pin.');
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
  if (!decimal.test(lat) || !decimal.test(lng) || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng)) || Math.abs(Number(lat)) > 90 || Math.abs(Number(lng)) > 180) {
    throw new DomainError('Use latitude between -90 and 90 and longitude between -180 and 180.');
  }
  return { latitude: Number(lat), longitude: Number(lng) };
}

export function parseProjectLocation(input: Record<string, unknown>, previous: ProjectDetails, previousLocation: string) {
  const text = (key: string, label: string, maximum: number, fallback = '') => {
    const value = String(input[key] ?? fallback).trim();
    if (value.length > maximum) throw new DomainError(`${label} must be ${maximum} characters or fewer.`);
    return value;
  };
  const areaText = String(input.builtUpAreaSqm ?? previous.builtUpAreaSqm ?? '').trim();
  if (areaText && (!/^\d+(?:\.\d{1,2})?$/.test(areaText) || !Number.isFinite(Number(areaText)) || Number(areaText) <= 0 || Number(areaText) > 100000000)) {
    throw new DomainError('Enter a built-up area above zero, up to 100,000,000 m², with at most two decimal places.');
  }
  const hasPin = input.latitude !== undefined || input.longitude !== undefined;
  const pin = hasPin ? parseProjectPin(input.latitude, input.longitude) : parseProjectPin(previous.latitude, previous.longitude);
  return {
    location: text('location', 'Exact location', 240, previousLocation),
    details: { ...previous,
      county: text('county', 'County', 80, previous.county),
      architecturalStyle: text('architecturalStyle', 'Architectural style', 120, previous.architecturalStyle),
      builtUpAreaSqm: areaText ? Number(areaText) : undefined,
      projectNature: text('projectNature', 'Nature of project', 120, previous.projectNature),
      latitude: pin?.latitude, longitude: pin?.longitude,
    },
  };
}
