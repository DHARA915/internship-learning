import { useEffect, useState, type ReactNode } from 'react';
import { Check, ChevronLeft, ChevronRight, CircleX, CloudUpload, Download, FileX, RotateCcw, Trash2 } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/utils/date';
import { documentStatusBadge, formatOf } from '../constants/documentRequest.status';
import type { DocumentRequest, DocumentRequestItem } from '../types/documentRequest.types';
import { StatusCell } from './requestCells';
import { personLabel } from './personLabel';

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
}

interface Props extends DocumentItemHandlers {
  item: DocumentRequestItem | null;
  request: DocumentRequest | undefined;
  /** Documents of the open accordions in list order, for ‹ ›. */
  items: DocumentRequestItem[];
  onNavigate: (item: DocumentRequestItem) => void;
  onClose: () => void;
  onRemoveFile?: (item: DocumentRequestItem) => void;
}

const when = (timestamp: string | null, actorName: string | null) => (timestamp ? `${formatDate(timestamp.slice(0, 10))}${actorName ? ` by ${actorName}` : ''}` : '—');

/** Loads the file into the page: /uploads is served with a strict CSP (no embedding), so PDFs open from a local copy. */
function useLocalCopy(url: string | null, kind: 'pdf' | 'text' | null) {
  const [state, setState] = useState<{ url: string | null; src?: string; text?: string; failed?: boolean }>({ url: null });
  useEffect(() => {
    if (!url || !kind) return undefined;
    let objectUrl: string | undefined;
    let live = true;
    fetch(url, { credentials: 'include' })
      .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(String(response.status)))))
      .then(async (blob) => {
        if (!live) return;
        if (kind === 'text') setState({ url, text: (await blob.text()).slice(0, 20000) });
        else { objectUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' })); setState({ url, src: objectUrl }); }
      })
      .catch(() => live && setState({ url, failed: true }));
    return () => { live = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [url, kind]);
  return state.url === url ? state : { url };
}

/** The file itself: images, PDFs and text show inline; other types only download. */
function Preview({ item }: { item: DocumentRequestItem }) {
  const kind = item.mime_type === 'application/pdf' ? 'pdf' : item.mime_type === 'text/plain' ? 'text' : null;
  const copy = useLocalCopy(item.file_url, kind);
  const note = (text: string) => <p className="grid h-40 place-items-center rounded-md border border-dashed border-border text-sm text-muted-foreground">{text}</p>;
  if (!item.file_url) return note('No document uploaded yet.');
  if (item.mime_type?.startsWith('image/')) return <img src={item.file_url} alt={item.file_name ?? 'Document'} className="mx-auto max-h-[420px] rounded-md border border-border object-contain" />;
  if (!kind) return note('No preview for this file type — use Download.');
  if (copy.failed) return note('The preview could not be loaded — use Download.');
  if (copy.text !== undefined) return <pre className="max-h-[420px] overflow-auto rounded-md border border-border bg-muted/40 p-3 text-xs whitespace-pre-wrap">{copy.text}</pre>;
  if (copy.src) return <iframe src={copy.src} title={item.file_name ?? 'Document'} className="h-[420px] w-full rounded-md border border-border bg-white" />;
  return note('Loading preview…');
}

/**
 * Horilla document window (the same for every role): Upload File, Approve, Reject, Download (plus Remove File and
 * Delete); each button shows only with the permission and is enabled by the document's `can`. Upload / Remove File
 * show only on the viewer's own document: HR and Admin view others' documents, they never change them. Below: the employee,
 * the document's details and a preview.
 */
export function DocumentItemDialog({ item, request, items, onNavigate, onClose, isOwn, onUpload, onRemoveFile, onApprove, onReject, onRequestAgain, onDelete }: Props) {
  const own = !!item && isOwn(item);
  const position = item ? items.findIndex((documentRequestItem) => documentRequestItem.id === item.id) : -1;
  const nav = (target: DocumentRequestItem | undefined, text: string, icon: ReactNode) => (
    <Button size="iconSm" aria-label={text} disabled={!target} onClick={() => target && onNavigate(target)}
      className="rounded-full hover:bg-primary-hover disabled:opacity-40">{icon}</Button>
  );
  const fields: [string, ReactNode][] = item && request ? [
    ['Status', <StatusCell status={documentStatusBadge(item)} />],
    ['Format', `${formatOf(request.format).label}${request.max_size_mb ? `, up to ${request.max_size_mb} MB` : ''}`],
    ['Issue date', item.issue_date ? formatDate(item.issue_date) : '—'],
    ['Expiry date', item.expiry_date ? formatDate(item.expiry_date) : '—'],
    ['Uploaded', when(item.uploaded_at, item.uploaded_by_name)],
    ['Reviewed', item.status === 'requested' ? '—' : when(item.decided_at, item.decided_by_name)],
    ...(item.reject_reason ? [[item.status === 'rejected' ? 'Reject reason' : 'Previous reject reason', item.reject_reason] as [string, ReactNode]] : []),
    ...(request.description ? [['Description', request.description] as [string, ReactNode]] : []),
  ] : [];
  const job = item && [item.employee.department, item.employee.job_position].filter(Boolean).join(' / ');

  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && onClose()}>
      {item && request && (
        <DialogContent title={`Upload ${request.title}`} size="lg"
          headerActions={<>{nav(items[position - 1], 'Previous', <ChevronLeft className="size-4" />)}{nav(position >= 0 ? items[position + 1] : undefined, 'Next', <ChevronRight className="size-4" />)}</>}>
          <div className="flex flex-wrap justify-end gap-2">
            {onUpload && own && <Button size="sm" className="bg-warning text-white hover:bg-warning/90" disabled={!item.can.upload} title={item.can.upload ? undefined : `This document is already ${item.status}`} onClick={() => onUpload(item)}><CloudUpload className="size-3.5" /> {item.file_url ? 'Change File' : 'Upload File'}</Button>}
            {onRemoveFile && own && item.file_url && <Button size="sm" variant="outline" disabled={!item.can.remove_file} onClick={() => onRemoveFile(item)}><FileX className="size-3.5" /> Remove File</Button>}
            {onApprove && <Button size="sm" className="bg-success hover:bg-success/90" disabled={!item.can.approve} onClick={() => onApprove(item)}><Check className="size-3.5" /> {item.status === 'approved' ? 'Approved' : 'Approve'}</Button>}
            {onReject && <Button size="sm" variant="destructive" disabled={!item.can.reject} onClick={() => onReject(item)}><CircleX className="size-3.5" /> {item.status === 'rejected' ? 'Rejected' : 'Reject'}</Button>}
            {onRequestAgain && item.status === 'rejected' && <Button size="sm" variant="outlinePrimary" disabled={!item.can.request_again} onClick={() => onRequestAgain(item)}><RotateCcw className="size-3.5" /> Request Again</Button>}
            {item.file_url && <Button size="sm" variant="outlinePrimary" asChild><a href={item.file_url} download={item.file_name ?? undefined}><Download className="size-3.5" /> Download</a></Button>}
            {onDelete && <Button size="sm" variant="destructive" disabled={!item.can.delete} onClick={() => onDelete(item)}><Trash2 className="size-3.5" /> Delete</Button>}
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Avatar size="lg" src={item.employee.photo_url} alt={item.employee.name} name={item.employee.name} />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-foreground">{personLabel(item.employee)}</p>
              {job && <p className="truncate text-xs text-text-soft">{job}</p>}
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
            {fields.map(([key, value]) => (
              <div key={key} className={key === 'Description' || key.endsWith('eject reason') ? 'col-span-2 min-w-0 text-xs sm:col-span-3' : 'min-w-0 text-xs'}>
                <dt className="text-muted-foreground">{key}</dt>
                <dd className="mt-1 font-medium break-words text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4"><Preview item={item} /></div>
        </DialogContent>
      )}
    </Dialog>
  );
}
