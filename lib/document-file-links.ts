import { DomainError, type Command } from './domain';
import { assertDocumentType, documentAttachmentFields, documentFileCategory, documentRecordProject, documentSection, isDrawingSection, type RecordSectionId } from './project-documents';
import type { DocumentAttachment, SuiteState } from './suite-types';

export type StoredDocumentFile = { projectId: string; category: string; name: string; contentType: string; size: number };

// Resolve metadata from private storage, never from values supplied by a browser.
export async function resolveDocumentFiles(state: SuiteState, command: Command, lookup: (id: string) => Promise<StoredDocumentFile | undefined>) {
  if (command.type !== 'project.document.save') return;
  const p = command.payload;
  const existing = p.documentId ? documentRecordProject(state.suite.projectDocuments, p.documentId) : undefined;
  const section = documentSection(existing?.section || p.section);
  if (isDrawingSection(section.id)) throw new DomainError('Use the drawing register for drawing revisions.');
  const projectId = existing?.projectId || String(p.projectId || '');
  const files: DocumentAttachment[] = [];
  for (const field of documentAttachmentFields(p)) {
    const id = p[field];
    if (typeof id !== 'string' || !id) throw new DomainError('An attachment has not finished uploading.');
    const file = await lookup(id);
    if (!file || file.projectId !== projectId || file.category !== documentFileCategory(section.id as RecordSectionId)) throw new DomainError('This attachment is not available in this project document section.', 403);
    assertDocumentType(section.id as RecordSectionId, file.contentType);
    if (files.some(item => item.fileId === id)) throw new DomainError('Choose each attachment only once.');
    files.push({ fileId: id, name: file.name, contentType: file.contentType, size: file.size });
  }
  p.documentFiles = files;
}
