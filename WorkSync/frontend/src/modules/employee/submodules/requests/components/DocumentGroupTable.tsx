import type { ReactNode } from 'react';
import { Check, ChevronDown, ChevronsDownUp, ChevronsUpDown, CircleX, CloudUpload, Eye, RotateCcw, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ActionsMenu, type MenuAction } from '@/components/common/ActionsMenu';
import { RowActionButton } from '@/components/common/DataTable';
import { formatDate } from '@/utils/date';
import { DOCUMENT_STATUS_STYLE, documentStatus, documentStatusBadge } from '../constants/documentRequest.status';
import type { DocumentRequest, DocumentRequestItem } from '../types/documentRequest.types';
import { StatusCell } from './requestCells';

type Item = DocumentRequestItem;
/** The handlers the user's role allows (a missing one hides its button); each row's `can` enables it. */
export interface DocumentItemHandlers {
  /** The viewer's own document: only they upload, change or remove its file (others only view it). */
  isOwn: (item: Item) => boolean;
  onUpload?: (item: Item) => void;
  onApprove?: (item: Item) => void;
  onReject?: (item: Item) => void;
  /** Ask again for a rejected document. */
  onRequestAgain?: (item: Item) => void;
  onDelete?: (item: Item) => void;
}

interface Props {
  groups: DocumentRequest[];
  loading: boolean;
  empty: ReactNode;
  /** Open accordions (controlled, so the tab can search inside them). */
  open: Set<number>;
  onToggleOpen: (id: number) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  /** Selected documents (item ids). */
  selected: Set<number>;
  onToggleItem: (id: number) => void;
  onToggleGroup: (group: DocumentRequest) => void;
  onToggleAll: () => void;
  onRowClick: (item: Item) => void;
  groupActions: (group: DocumentRequest) => MenuAction[];
  handlers: DocumentItemHandlers;
}

const GRID = 'grid grid-cols-[40px_minmax(220px,1fr)_130px_120px_200px] items-center';
const box = 'size-4 accent-primary';

/**
 * Horilla Document Requests list (only used by this module): one accordion per request (checkbox, count, title, ⋮ Edit /
 * Delete), its documents inside — "Upload <title> -- <employee>", Status, Date and Upload / Approve / Reject / Delete —
 * plus Expand All / Collapse All. Rows open the document window.
 */
export function DocumentGroupTable({
  groups, loading, empty, open, onToggleOpen, onExpandAll, onCollapseAll, selected, onToggleItem, onToggleGroup, onToggleAll, onRowClick, groupActions, handlers: handlers,
}: Props) {
  const allIds = groups.flatMap((group) => group.items.map((documentRequestItem) => documentRequestItem.id));
  const allOn = allIds.length > 0 && allIds.every((id) => selected.has(id));

  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <div className="min-w-[680px]" role="table" aria-label="Document requests">
        <div className="flex justify-end gap-2 border-b border-border p-2">
          <Button variant="outline" size="sm" onClick={onExpandAll} disabled={!groups.length}><ChevronsUpDown className="size-3.5" /> Expand All</Button>
          <Button variant="outline" size="sm" onClick={onCollapseAll} disabled={!open.size}><ChevronsDownUp className="size-3.5" /> Collapse All</Button>
        </div>
        <div role="row" className={cn(GRID, 'border-b border-border bg-muted/40 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase')}>
          <span role="columnheader" className="grid place-items-center py-2.5"><input type="checkbox" className={box} aria-label="Select all documents" checked={allOn} disabled={!allIds.length} onChange={onToggleAll} /></span>
          <span role="columnheader" className="px-2">Document</span>
          <span role="columnheader" className="px-2">Status</span>
          <span role="columnheader" className="px-2">Date</span>
          <span role="columnheader" className="px-2 text-center">Actions</span>
        </div>

        {loading && !groups.length && <p className="p-6 text-center text-sm text-muted-foreground">Loading…</p>}
        {!loading && !groups.length && empty}

        <div className="space-y-2 p-2">
          {groups.map((group) => {
            const isOpen = open.has(group.id);
            const ids = group.items.map((documentRequestItem) => documentRequestItem.id);
            const enabled = ids.length > 0 && ids.every((id) => selected.has(id));
            const some = !enabled && ids.some((id) => selected.has(id));
            return (
              <div key={group.id} role="rowgroup" className="overflow-hidden rounded-md border border-border">
                <div role="row" className={cn('flex items-center gap-2 bg-primary/5 px-2 py-2', isOpen && 'border-b border-border')}>
                  <span className="grid w-6 place-items-center">
                    <input type="checkbox" className={box} aria-label={`Select ${group.title}`} checked={enabled} disabled={!ids.length}
                      ref={(input) => { if (input) input.indeterminate = some; }} onChange={() => onToggleGroup(group)} />
                  </span>
                  <Button variant="bare" type="button" aria-expanded={isOpen} onClick={() => onToggleOpen(group.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-semibold text-foreground">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-semibold text-white" aria-label={`${ids.length} documents`}>{ids.length}</span>
                    <span className="truncate">{group.title}</span>
                    {group.description && <span className="hidden truncate text-xs font-normal text-muted-foreground md:inline">— {group.description}</span>}
                  </Button>
                  <ActionsMenu label={`Actions for ${group.title}`} actions={groupActions(group)} />
                  <Button variant="bare" type="button" aria-label={isOpen ? `Collapse ${group.title}` : `Expand ${group.title}`} onClick={() => onToggleOpen(group.id)}
                    className="grid size-7 place-items-center rounded-full hover:bg-muted">
                    <ChevronDown className={cn('size-4 transition-transform', isOpen && 'rotate-180')} />
                  </Button>
                </div>
                {isOpen && (
                  <div role="rowgroup">
                    {!group.items.length && <p className="p-3 text-center text-xs text-muted-foreground">No documents in this request.</p>}
                    {group.items.map((documentRequestItem) => (
                      <div key={documentRequestItem.id} role="row" tabIndex={0} onClick={() => onRowClick(documentRequestItem)} onKeyDown={(event) => { if (event.key === 'Enter') onRowClick(documentRequestItem); }}
                        className={cn(GRID, 'min-h-11 cursor-pointer border-b border-l-4 border-border py-1 text-[13px] last:border-b-0 hover:bg-muted/50', DOCUMENT_STATUS_STYLE[documentStatus(documentRequestItem)].edge)}>
                        <span role="cell" className="grid place-items-center py-2" onClick={(event) => event.stopPropagation()}>
                          <input type="checkbox" className={box} aria-label={`Select ${documentRequestItem.employee.name}`} checked={selected.has(documentRequestItem.id)} onChange={() => onToggleItem(documentRequestItem.id)} />
                        </span>
                        <span role="cell" className="flex min-w-0 items-center gap-2 px-2">
                          <Avatar size="xs" src={documentRequestItem.employee.photo_url} alt={documentRequestItem.employee.name} />
                          <span className="truncate" title={`Upload ${group.title} -- ${documentRequestItem.employee.name}`}>Upload {group.title} -- {documentRequestItem.employee.name}</span>
                        </span>
                        <span role="cell" className="px-2"><StatusCell status={documentStatusBadge(documentRequestItem)} /></span>
                        <span role="cell" className="px-2 whitespace-nowrap">{formatDate((documentRequestItem.uploaded_at ?? group.created_at).slice(0, 10))}</span>
                        <span role="cell" className="flex justify-center gap-1 px-2" onClick={(event) => event.stopPropagation()}>
                          <RowActionButton label="View details" title="View details" onClick={() => onRowClick(documentRequestItem)}><Eye /></RowActionButton>
                          {handlers.onUpload && handlers.isOwn(documentRequestItem) && <RowActionButton label={documentRequestItem.file_url ? 'Change document' : 'Upload document'} title={documentRequestItem.can.upload ? (documentRequestItem.file_url ? 'Change document' : 'Upload document') : `This document is already ${documentRequestItem.status}`} disabled={!documentRequestItem.can.upload} className="disabled:opacity-40" onClick={() => handlers.onUpload!(documentRequestItem)}><CloudUpload /></RowActionButton>}
                          {handlers.onApprove && <RowActionButton tone="success" label="Approve" disabled={!documentRequestItem.can.approve} className="disabled:opacity-50" onClick={() => handlers.onApprove!(documentRequestItem)}><Check /></RowActionButton>}
                          {handlers.onReject && <RowActionButton tone="danger" label="Reject" disabled={!documentRequestItem.can.reject} className="disabled:opacity-50" onClick={() => handlers.onReject!(documentRequestItem)}><CircleX /></RowActionButton>}
                          {handlers.onRequestAgain && <RowActionButton label="Request again" title={documentRequestItem.can.request_again ? 'Request again: the employee uploads a new file' : 'Only a rejected document can be requested again'} disabled={!documentRequestItem.can.request_again} className="disabled:opacity-40" onClick={() => handlers.onRequestAgain!(documentRequestItem)}><RotateCcw /></RowActionButton>}
                          {handlers.onDelete && <RowActionButton label="Delete" disabled={!documentRequestItem.can.delete} className="disabled:opacity-40" onClick={() => handlers.onDelete!(documentRequestItem)}><Trash2 /></RowActionButton>}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
