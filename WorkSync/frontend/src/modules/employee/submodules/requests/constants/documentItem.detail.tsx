import { Check, CircleX, CloudUpload, Download, FileX, RotateCcw, Trash2 } from 'lucide-react';
import type { DetailAction, DetailFact, DetailHeading } from '@/components/common/RecordDetailDialog';
import { formatDate } from '@/utils/date';
import { StatusCell } from '../components/requestCells';
import { personLabel } from '../components/personLabel';
import type { DocumentRequest, DocumentRequestItem } from '../types/documentRequest.types';
import { documentStatusBadge, formatOf } from './documentRequest.status';

/** The handlers the user's role allows (a missing one hides its button); each row's `can` enables it. */
export interface DocumentItemHandlers {
  /** The viewer's own document: only they upload, change or remove its file (others only view it). */
  isOwn: (item: DocumentRequestItem) => boolean;
  onUpload?: (item: DocumentRequestItem) => void;
  onApprove?: (item: DocumentRequestItem) => void;
  onReject?: (item: DocumentRequestItem) => void;
  /** Ask again for a rejected document. */
  onRequestAgain?: (item: DocumentRequestItem) => void;
  onDelete?: (item: DocumentRequestItem) => void;
  onRemoveFile?: (item: DocumentRequestItem) => void;
}

const when = (timestamp: string | null, actorName: string | null) => (timestamp ? `${formatDate(timestamp.slice(0, 10))}${actorName ? ` by ${actorName}` : ''}` : '—');

/** Saves the document's file through the browser (the same download the old link did). */
function download(item: DocumentRequestItem) {
  const link = document.createElement('a');
  link.href = item.file_url!;
  link.download = item.file_name ?? '';
  link.click();
}

/**
 * The details window of one document (the same for every role): Upload File, Approve, Reject, Download (plus Remove File, Request Again and Delete); each button shows
 * only with the permission and is enabled by the document's `can`. Upload / Remove File show only on the viewer's own document: HR and Admin view others' documents,
 * they never change them. Below the facts goes the file preview.
 */
export function documentItemDetail(item: DocumentRequestItem, request: DocumentRequest, handlers: DocumentItemHandlers): { title: string; heading: DetailHeading; facts: DetailFact[]; actions: (DetailAction | false)[] } {
  const own = handlers.isOwn(item);
  const job = [item.employee.department, item.employee.job_position].filter(Boolean).join(' / ');
  const facts: DetailFact[] = [
    { label: 'Status', value: <StatusCell status={documentStatusBadge(item)} /> },
    { label: 'Format', value: `${formatOf(request.format).label}${request.max_size_mb ? `, up to ${request.max_size_mb} MB` : ''}` },
    { label: 'Issue date', value: item.issue_date ? formatDate(item.issue_date) : '—' },
    { label: 'Expiry date', value: item.expiry_date ? formatDate(item.expiry_date) : '—' },
    { label: 'Uploaded', value: when(item.uploaded_at, item.uploaded_by_name) },
    { label: 'Reviewed', value: item.status === 'requested' ? '—' : when(item.decided_at, item.decided_by_name) },
    ...(item.reject_reason ? [{ label: item.status === 'rejected' ? 'Reject reason' : 'Previous reject reason', value: item.reject_reason, wide: true }] : []),
    ...(request.description ? [{ label: 'Description', value: request.description, wide: true }] : []),
  ];
  const actions: (DetailAction | false)[] = [
    !!handlers.onUpload && own && { label: item.file_url ? 'Change File' : 'Upload File', icon: <CloudUpload className="size-3.5" />, variant: 'outlinePrimary', disabled: !item.can.upload, onClick: () => handlers.onUpload!(item) },
    !!handlers.onRemoveFile && own && !!item.file_url && { label: 'Remove File', icon: <FileX className="size-3.5" />, variant: 'outline', disabled: !item.can.remove_file, onClick: () => handlers.onRemoveFile!(item) },
    !!handlers.onApprove && { label: item.status === 'approved' ? 'Approved' : 'Approve', icon: <Check className="size-3.5" />, tone: 'success', disabled: !item.can.approve, onClick: () => handlers.onApprove!(item) },
    !!handlers.onReject && { label: item.status === 'rejected' ? 'Rejected' : 'Reject', icon: <CircleX className="size-3.5" />, variant: 'destructive', disabled: !item.can.reject, onClick: () => handlers.onReject!(item) },
    !!handlers.onRequestAgain && item.status === 'rejected' && { label: 'Request Again', icon: <RotateCcw className="size-3.5" />, variant: 'outlinePrimary', disabled: !item.can.request_again, onClick: () => handlers.onRequestAgain!(item) },
    !!item.file_url && { label: 'Download', icon: <Download className="size-3.5" />, variant: 'outlinePrimary', onClick: () => download(item) },
    !!handlers.onDelete && { label: 'Delete', icon: <Trash2 className="size-3.5" />, variant: 'destructive', disabled: !item.can.delete, onClick: () => handlers.onDelete!(item) },
  ];
  return {
    title: `Upload ${request.title}`,
    heading: { look: 'person', avatar: { src: item.employee.photo_url, name: item.employee.name }, title: personLabel(item.employee), subtitle: job || undefined },
    facts, actions,
  };
}
