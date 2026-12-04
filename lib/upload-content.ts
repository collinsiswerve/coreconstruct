import { unzipSync } from 'fflate';
import { DomainError } from './domain';

export function detectUploadContent(bytes: Uint8Array, name = '', suppliedType = ''): string {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  const extension = name.split('.').at(-1)?.toLowerCase();
  if (ascii(0, 4) === '%PDF') return 'application/pdf';
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return 'audio/wav';
  if (ascii(0, 3) === 'ID3' || bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return 'audio/mpeg';
  if (ascii(0, 4) === 'OggS') return 'audio/ogg';
  if (ascii(4, 8) === 'ftyp') return extension === 'm4a' || suppliedType.startsWith('audio/') || /^M4[AB] /.test(ascii(8, 12)) ? 'audio/mp4' : 'video/mp4';
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3 && ascii(0, Math.min(4096, bytes.length)).includes('webm')) return suppliedType.startsWith('video/') ? 'video/webm' : 'audio/webm';
  if ([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((value, index) => bytes[index] === value)) {
    if (extension === 'doc') return 'application/msword';
    if (extension === 'xls') return 'application/vnd.ms-excel';
  }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && ['docx', 'xlsx'].includes(extension || '')) {
    try {
      const selected = unzipSync(bytes, { filter: entry => ['[Content_Types].xml', 'word/document.xml', 'xl/workbook.xml'].includes(entry.name) && entry.originalSize <= 4 * 1024 * 1024 });
      const types = new TextDecoder().decode(selected['[Content_Types].xml'] || new Uint8Array());
      if (extension === 'docx' && selected['word/document.xml'] && types.includes('application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      if (extension === 'xlsx' && selected['xl/workbook.xml'] && types.includes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    } catch { /* A damaged or unsupported office package is rejected below. */ }
  }
  if (extension === 'csv' && !bytes.includes(0)) return 'text/csv';
  throw new DomainError('Choose a supported PDF, Word, image, audio, video or BoQ spreadsheet file.');
}
