import { DomainError } from './domain';
import type { Drawing, ProjectDocument, Role } from './suite-types';

export const documentSections = [
  { id: 'client-brief', label: 'Client brief', hint: 'Type the brief, attach documents or photos, or add a voice note or short video.' },
  { id: 'land-ownership', label: 'Land ownership', hint: 'Attach the title deed or ownership documents and highlight anything that needs attention.' },
  { id: 'survey-map', label: 'Survey map', hint: 'Keep the survey map and notes about boundaries, dimensions or site references together.' },
  { id: 'land-search', label: 'Land search', hint: 'Attach land search documents and any notes or matters to follow up.' },
  { id: 'contract', label: 'Contract', hint: 'Attach signed contracts, addenda and notes about the agreed scope.' },
  { id: 'construction-permit', label: 'Construction permit', hint: 'Attach the construction permit and relevant conditions or notes.' },
  { id: 'architectural', label: 'Architectural drawings', hint: 'Keep architectural drawing revisions, notes and the current issued drawings together.', drawing: true },
  { id: 'structural', label: 'Structural drawings', hint: 'Keep structural drawing revisions, notes and the current issued drawings together.', drawing: true },
  { id: 'mep', label: 'MEP drawings', hint: 'Keep mechanical, electrical and plumbing drawing revisions and notes together.', drawing: true },
  { id: 'boq', label: 'BoQ', hint: 'Store BoQ documents and supporting records together.' },
  { id: 'nema', label: 'NEMA compliance', hint: 'Attach the NEMA certificate and supporting notes.' },
  { id: 'nca', label: 'NCA compliance', hint: 'Attach the NCA certificate and supporting notes.' },
] as const;
export type DocumentSectionId = typeof documentSections[number]['id'];
export type RecordSectionId = Exclude<DocumentSectionId, 'architectural' | 'structural' | 'mep'>;
export const maxDocumentFiles = 10;
export const maxDocumentBytes = 8 * 1024 * 1024;
export function documentSection(id: unknown) {
  const section = documentSections.find(item => item.id === id);
  if (!section) throw new DomainError('Choose a project document section.');
  return section;
}
export const isDrawingSection = (id: string) => ['architectural', 'structural', 'mep'].includes(id);
export function canReadDocumentSection(role: Role, section: string) {
  return role === 'admin' || role === 'pm' || role === 'architect' && ['client-brief', 'survey-map', 'architectural', 'structural', 'mep'].includes(section)
    || role === 'foreman' && isDrawingSection(section);
}
export function assertDocumentAccess(role: Role, section: string, write = false) {
  documentSection(section);
  if (!canReadDocumentSection(role, section) || write && role === 'foreman') throw new DomainError('Your project role cannot access this document section.', 403);
}
export const documentFileCategory = (section: RecordSectionId) => 'project-document:' + section;
export function fileDocumentSection(category: string): RecordSectionId | undefined {
  if (!category.startsWith('project-document:')) return undefined;
  const id = category.slice('project-document:'.length);
  return documentSections.some(item => item.id === id) && !isDrawingSection(id) ? id as RecordSectionId : undefined;
}
export const standardDocumentTypes = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
export const briefMediaTypes = new Set(['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/mp4', 'video/mp4', 'video/webm']);
export const boqDocumentTypes = new Set(['application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv']);
export function assertDocumentType(section: RecordSectionId, contentType: string) {
  if (!standardDocumentTypes.has(contentType) && !(section === 'client-brief' && briefMediaTypes.has(contentType)) && !(section === 'boq' && boqDocumentTypes.has(contentType))) {
    throw new DomainError(section === 'client-brief' ? 'Use a PDF, Word document, image, audio note or short video.' : section === 'boq' ? 'Use PDF, Word, images, Excel or CSV for BoQ records.' : 'Use PDF, Word or an image for this document.');
  }
}
export const documentAccept = (section: string) => '.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp' + (section === 'client-brief' ? ',.mp3,.wav,.ogg,.webm,.m4a,.mp4' : section === 'boq' ? ',.xls,.xlsx,.csv' : '');
export function drawingSection(drawing: Pick<Drawing, 'discipline'>): 'architectural' | 'structural' | 'mep' {
  const discipline = drawing.discipline.toLowerCase();
  return /struct|civil/.test(discipline) ? 'structural' : /mep|mechanical|electrical|plumb|services/.test(discipline) ? 'mep' : 'architectural';
}
export const sameDrawingSeries = (left: Pick<Drawing, 'sheetCode' | 'discipline' | 'projectId'>, right: Pick<Drawing, 'sheetCode' | 'discipline' | 'projectId'>) => left.projectId === right.projectId
  && left.sheetCode.trim().toLowerCase() === right.sheetCode.trim().toLowerCase() && left.discipline.trim().toLowerCase() === right.discipline.trim().toLowerCase();
export const documentAttachmentFields = (payload: Record<string, unknown>) => {
  const fields = payload.attachmentFields ?? [];
  if (!Array.isArray(fields) || fields.length > maxDocumentFiles || new Set(fields).size !== fields.length || fields.some(field => typeof field !== 'string' || !/^attachment[A-J]$/.test(field))) throw new DomainError('Choose up to ten files for one document record.');
  return fields as string[];
};
export function documentRecordProject(records: ProjectDocument[], id: unknown) {
  return records.find(record => record.id === id) || (() => { throw new DomainError('Document record was not found.', 404); })();
}
