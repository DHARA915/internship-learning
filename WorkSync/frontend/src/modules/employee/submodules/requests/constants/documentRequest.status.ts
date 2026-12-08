import type { StatusBadgeInfo } from '../components/requestColumns';
import type { DocumentDisplayStatus, DocumentFormat, DocumentRequestItem, DocumentRequestListParams } from '../types/documentRequest.types';

/** Horilla document statuses: No Document (grey), Submitted (amber), Approved (green), Rejected (red). */
export const DOCUMENT_STATUS_STYLE: Record<DocumentDisplayStatus, { label: string; edge: string; dot: string }> = {
  rejected: { label: 'Rejected', edge: 'border-l-destructive', dot: 'bg-destructive' },
  approved: { label: 'Approved', edge: 'border-l-online', dot: 'bg-online' },
  submitted: { label: 'Submitted', edge: 'border-l-warning', dot: 'bg-warning' },
  none: { label: 'No Document', edge: 'border-l-border', dot: 'bg-muted-foreground' },
};
export const DOCUMENT_STATUS_ORDER: DocumentDisplayStatus[] = ['rejected', 'approved', 'submitted', 'none'];

export const documentStatus = (documentRequestItem: Pick<DocumentRequestItem, 'status' | 'file_url'>): DocumentDisplayStatus =>
  (documentRequestItem.status === 'requested' ? (documentRequestItem.file_url ? 'submitted' : 'none') : documentRequestItem.status);

/** List filter for a shown status. */
export const statusParams = (text: string | undefined): Pick<DocumentRequestListParams, 'status' | 'submitted'> =>
  text === 'none' ? { status: 'requested', submitted: 'false' } : text === 'submitted' ? { status: 'requested', submitted: 'true' }
    : text === 'requested' || text === 'approved' || text === 'rejected' ? { status: text } : {};

export function documentStatusBadge(documentRequestItem: Pick<DocumentRequestItem, 'status' | 'file_url' | 'reject_reason'>): StatusBadgeInfo {
  const documentDisplayStatus = documentStatus(documentRequestItem);
  const label = DOCUMENT_STATUS_STYLE[documentDisplayStatus].label;
  if (documentDisplayStatus === 'approved') return { label, tone: 'success', hint: 'Approved; also listed in the employee profile (Documents)' };
  if (documentDisplayStatus === 'rejected') return { label, tone: 'danger', hint: documentRequestItem.reject_reason ?? 'Rejected' };
  if (documentDisplayStatus === 'submitted') return { label, tone: 'warning', hint: 'Uploaded, waiting for review' };
  return { label, tone: 'neutral', hint: documentRequestItem.reject_reason ? `Requested again (previously rejected: ${documentRequestItem.reject_reason})` : 'Waiting for the employee to upload' };
}

/** Horilla format choices; `accept` / `types` drive the file picker (the server checks again). */
export const DOCUMENT_FORMATS: { value: DocumentFormat; label: string; accept: string; types: Record<string, string> }[] = [
  { value: 'any', label: 'Any', accept: '.pdf,.txt,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png', types: {
    'application/pdf': 'PDF', 'text/plain': 'TXT', 'application/msword': 'Word', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word',
    'application/vnd.ms-excel': 'Excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel', 'image/jpeg': 'JPG', 'image/png': 'PNG',
  } },
  { value: 'pdf', label: 'PDF', accept: '.pdf', types: { 'application/pdf': 'PDF' } },
  { value: 'txt', label: 'TXT', accept: '.txt', types: { 'text/plain': 'TXT' } },
  { value: 'docx', label: 'DOCX', accept: '.doc,.docx', types: { 'application/msword': 'Word', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word' } },
  { value: 'xlsx', label: 'XLSX', accept: '.xls,.xlsx', types: { 'application/vnd.ms-excel': 'Excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel' } },
  { value: 'jpg', label: 'JPG', accept: '.jpg,.jpeg', types: { 'image/jpeg': 'JPG' } },
  { value: 'png', label: 'PNG', accept: '.png', types: { 'image/png': 'PNG' } },
];
export const formatOf = (documentFormat: DocumentFormat) => DOCUMENT_FORMATS.find((format) => format.value === documentFormat) ?? DOCUMENT_FORMATS[0]!;
