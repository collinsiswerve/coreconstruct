import { DomainError, validDate } from './domain';
import type { ConsultantRecord } from './suite-types';

export const consultantSections = [
  { id: 'architect', label: 'Architect', description: 'Design, drawings and architectural coordination.' },
  { id: 'engineer', label: 'Engineer', description: 'Engineering design and technical coordination.' },
  { id: 'qs', label: 'QS', description: 'Quantities, costing and commercial coordination.' },
] as const;
export type ConsultantDiscipline = typeof consultantSections[number]['id'];
export type ConsultantFields = Pick<ConsultantRecord, 'name' | 'progressPercent' | 'progress' | 'startDate' | 'targetDate' | 'timeline' | 'warning' | 'notes'>;
export function consultantSection(value: unknown) {
  const section = consultantSections.find(section => section.id === value);
  if (!section) throw new DomainError('Choose Architect, Engineer or QS.');
  return section;
}
export const emptyConsultant = (): ConsultantFields => ({ name: '', progressPercent: undefined, progress: '', startDate: '', targetDate: '', timeline: '', warning: '', notes: '' });

export function parseConsultant(input: Record<string, unknown>, previous: ConsultantFields = emptyConsultant()): ConsultantFields {
  const text = (key: keyof ConsultantFields, max: number, label: string) => {
    if (input[key] === undefined) return String(previous[key] ?? '');
    if (typeof input[key] !== 'string' || (input[key] as string).trim().length > max) throw new DomainError(`${label} must be text with no more than ${max.toLocaleString()} characters.`);
    return (input[key] as string).trim();
  };
  let progressPercent = previous.progressPercent;
  if (input.progressPercent !== undefined) {
    const value = input.progressPercent;
    if (value === '' || value === null) progressPercent = undefined;
    else {
      if (!['string', 'number'].includes(typeof value) || !/^\d{1,3}(\.\d)?$/.test(String(value).trim()) || Number(value) > 100) throw new DomainError('Progress must be from 0 to 100%, with at most one decimal place. Leave it blank if not yet reported.');
      progressPercent = Number(value);
    }
  }
  const date = (key: 'startDate' | 'targetDate') => input[key] === undefined ? previous[key] : input[key] === '' ? '' : validDate(input[key]);
  const startDate = date('startDate'), targetDate = date('targetDate');
  if (startDate && targetDate && targetDate < startDate) throw new DomainError('The target date cannot be before the start date.');
  return { name: text('name', 160, 'Name'), progressPercent, progress: text('progress', 4000, 'Progress update'), startDate, targetDate, timeline: text('timeline', 4000, 'Timeline'), warning: text('warning', 4000, 'Warning'), notes: text('notes', 6000, 'Notes') };
}
