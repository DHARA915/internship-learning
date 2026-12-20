import { useEffect, useMemo, useState } from 'react';
import { Check, CircleX, CloudUpload, Eye, RotateCcw, SquareCheck, SquareX, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar } from '@/components/ui/avatar';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DeleteConfirmationDialog, type DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import { SelectionBar } from '@/components/common/SelectionBar';
import { ActionsMenu } from '@/components/common/ActionsMenu';
import { RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { formatDate } from '@/utils/date';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useDocumentRequestMutations, useDocumentRequests } from '@/hooks/queries/employee/useDocumentRequests';
import { documentRequestService } from '../services/documentRequest.service';
import type { RequestTabConfig } from '../constants/requests.tabs';
import { DOCUMENT_STATUS_ORDER, DOCUMENT_STATUS_STYLE, documentStatus, documentStatusBadge, statusParams } from '../constants/documentRequest.status';
import { documentRequestFilterSections } from '../constants/documentRequest.filters';
import type { DocumentRequest, DocumentRequestItem, DocumentRequestListParams } from '../types/documentRequest.types';
import { useRequestList } from '../hooks/useRequestList';
import { BulkActionsMenu } from '@/components/common/BulkActionsMenu';
import { StatusCell } from './requestCells';
import { QuickFilters } from '@/components/common/QuickFilters';
import { statusQuickFilters } from '../constants/statusChips';
import { DocumentRequestFormDialog, type DocumentRequestFormTarget } from './DocumentRequestFormDialog';
import { DocumentUploadDialog } from './DocumentUploadDialog';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { documentItemDetail, type DocumentItemHandlers } from '../constants/documentItem.detail';
import { DocumentPreview } from './DocumentPreview';
import { rejectPrompt } from '@/components/common/actionText';
import { plural } from '@/utils/plural';

const STATUS_CHIPS = statusQuickFilters(DOCUMENT_STATUS_ORDER, DOCUMENT_STATUS_STYLE);
const documentRequestPermissions = PERMISSIONS.documentRequest;
type Item = DocumentRequestItem;
type Row = Item & { request: DocumentRequest };
type Confirm = { message: string; label: string; run: () => Promise<string> } | null;
const has = (text: string, queryBuilder: string) => text.toLowerCase().includes(queryBuilder.toLowerCase());

/**
 * Employee → Requests → Document Requests (Horilla): one accordion per requested document, each employee's document
 * inside. HR creates / edits / deletes requests and approves or rejects documents; employees upload, change or remove
 * their own until it is decided. Search: with every accordion collapsed it matches request titles, otherwise the
 * employees inside the open accordions. What each row allows comes from the server (`can`).
 */
export function DocumentRequestsTab({ tab }: { tab: RequestTabConfig }) {
  const { can, scopeOf, employeeId } = usePermission();
  const allowed = { create: can(documentRequestPermissions.create), upload: can(documentRequestPermissions.upload), approve: can(documentRequestPermissions.approve), delete: can(documentRequestPermissions.delete) && scopeOf(documentRequestPermissions.delete) !== 'own' };
  const { data: lookups } = useScopedLookups(documentRequestPermissions.view);
  const mutations = useDocumentRequestMutations();

  const list = useRequestList<'created'>('employee.requests.document-requests', 'created');
  const { status, request_ids: requestIds, ...work } = list.serverFilters;
  const params: DocumentRequestListParams = { ...work, ...statusParams(status), request_ids: requestIds || undefined };
  const query = useDocumentRequests(params);
  const groups = useMemo(() => query.data ?? [], [query.data]);
  // Every request the user can see (not narrowed by the filters), for the Document Request filter.
  const { data: allRequests } = useDocumentRequests({}, list.filterOpen);
  const sections = useMemo(() => documentRequestFilterSections(lookups, allRequests ?? []), [lookups, allRequests]);
  const chips = describeFilters(sections, list.filters);

  // One row per document under its request (the group header); search matches the request title or the employee.
  const rows = useMemo<Row[]>(() => {
    const flat = groups.flatMap((group) => group.items.map((documentRequestItem) => ({ ...documentRequestItem, request: group })));
    const text = list.search;
    return text ? flat.filter((row) => has(row.request.title, text) || has(row.employee.name, text) || has(row.employee.badge_id ?? '', text)) : flat;
  }, [groups, list.search]);
  const requestOf = (documentRequestItem: Item | null) => (documentRequestItem ? groups.find((group) => group.id === documentRequestItem.document_request_id) : undefined);
  const latest = (currentDocumentRequestItem: Item | null) => (currentDocumentRequestItem ? (requestOf(currentDocumentRequestItem)?.items.find((documentRequestItem) => documentRequestItem.id === currentDocumentRequestItem.id) ?? null) : null);
  const sel = useRowSelection(rows);
  const picked = sel.pickedRows;
  const clear = sel.clear;

  // Dialogs.
  const [form, setForm] = useState<DocumentRequestFormTarget>(null);
  const [viewing, setViewing] = useState<Item | null>(null);
  const [uploading, setUploading] = useState<Item | null>(null);
  const [rejecting, setRejecting] = useState<Item[] | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);
  // Deleting a whole document request (the group, not one employee's document): the dependency-breakdown dialog.
  const [groupDeleting, setGroupDeleting] = useState<DocumentRequest | null>(null);
  const [groupUsage, setGroupUsage] = useState<DeleteUsage | null>(null);
  const [groupUsageLoading, setGroupUsageLoading] = useState(false);
  useEffect(() => {
    if (!groupDeleting) return;
    setGroupUsage(null);
    setGroupUsageLoading(true);
    documentRequestService.usage([groupDeleting.id]).then(setGroupUsage).finally(() => setGroupUsageLoading(false));
  }, [groupDeleting]);
  const shownItem = latest(viewing);

  const run = (work: () => Promise<string>, after?: () => void) => {
    setBusy(true);
    void work().then((msg) => { toast.success(msg); after?.(); })
      .catch((error: Error) => toast.error(error.message))
      .finally(() => { setBusy(false); setConfirm(null); });
  };
  const bulkDone = (verb: string) => ({ done, skipped }: { done: number; skipped: number }) => {
    if (skipped) toast.warning(`${plural(skipped, 'document')} skipped (not allowed, no file or already decided).`);
    clear();
    return `${plural(done, 'document')} ${verb}.`;
  };

  const handlers: DocumentItemHandlers = {
    isOwn: (documentRequestItem) => employeeId !== null && documentRequestItem.employee.id === employeeId,
    onUpload: allowed.upload ? setUploading : undefined,
    onRemoveFile: allowed.upload ? (documentRequestItem) => setConfirm({
      message: `Remove the uploaded file of ${documentRequestItem.employee.name}?`, label: 'Remove',
      run: () => mutations.removeFile.mutateAsync({ id: documentRequestItem.id, version: documentRequestItem.version }).then(() => 'File removed.'),
    }) : undefined,
    onApprove: allowed.approve ? (documentRequestItem) => setConfirm({
      message: `Approve ${documentRequestItem.employee.name}'s document? It will also be listed in their profile.`, label: 'Approve',
      run: () => mutations.approve.mutateAsync({ id: documentRequestItem.id, version: documentRequestItem.version }).then(() => 'Document approved.'),
    }) : undefined,
    onReject: allowed.approve ? (documentRequestItem) => setRejecting([documentRequestItem]) : undefined,
    onRequestAgain: allowed.approve ? (documentRequestItem) => setConfirm({
      message: `Ask ${documentRequestItem.employee.name} to upload this document again? The rejected file will be removed; the reject reason stays so they know what to fix.`, label: 'Request Again',
      run: () => mutations.requestAgain.mutateAsync({ id: documentRequestItem.id, version: documentRequestItem.version }).then(() => `${documentRequestItem.employee.name} can now upload the document again.`),
    }) : undefined,
    onDelete: allowed.delete ? (documentRequestItem) => setConfirm({
      message: `Remove ${documentRequestItem.employee.name} from this document request?${documentRequestItem.status === 'approved' ? ' The approved copy stays in their profile.' : ''}`, label: 'Delete',
      run: () => mutations.removeItems.mutateAsync([documentRequestItem.id]).then(() => { if (viewing?.id === documentRequestItem.id) setViewing(null); return 'Document deleted.'; }),
    }) : undefined,
  };
  const groupActions = (documentRequest: DocumentRequest) => [
    ...(documentRequest.can.edit ? [{ label: 'Edit', onSelect: () => setForm({ mode: 'edit', row: documentRequest }) }] : []),
    ...(documentRequest.can.delete ? [{
      label: 'Delete', tone: 'danger' as const, onSelect: () => setGroupDeleting(documentRequest),
    }] : []),
  ];
  const needSelection = () => toast.info('Select at least one document first.');

  const requestActions = (documentRequest: DocumentRequest) => <ActionsMenu label={`Actions for ${documentRequest.title}`} actions={groupActions(documentRequest)} />;
  const columns: DataTableColumn<Row>[] = [
    { key: 'status', header: 'Status', width: 130, text: (row) => documentStatusBadge(row).label, cell: (row) => <StatusCell status={documentStatusBadge(row)} /> },
    { key: 'date', header: 'Date', width: 120, text: (row) => formatDate((row.uploaded_at ?? row.request.created_at).slice(0, 10)) },
  ];
  const primaryColumn: DataTableColumn<Row> = {
    key: 'document', header: 'Document', width: 260,
    text: (row) => `Upload ${row.request.title} -- ${row.employee.name}`,
    cell: (row) => <span className="flex items-center gap-2"><Avatar size="xs" src={row.employee.photo_url} alt={row.employee.name} /><span className="truncate">Upload {row.request.title} -- {row.employee.name}</span></span>,
  };
  const actions = (row: Row) => (
    <>
      <RowActionButton label="View details" title="View details" onClick={() => setViewing(row)}><Eye /></RowActionButton>
      {handlers.onUpload && handlers.isOwn(row) && <RowActionButton label={row.file_url ? 'Change document' : 'Upload document'} title={row.can.upload ? (row.file_url ? 'Change document' : 'Upload document') : `This document is already ${row.status}`} disabled={!row.can.upload} className="disabled:opacity-40" onClick={() => handlers.onUpload!(row)}><CloudUpload /></RowActionButton>}
      {handlers.onApprove && <RowActionButton tone="success" label="Approve" disabled={!row.can.approve} className="disabled:opacity-50" onClick={() => handlers.onApprove!(row)}><Check /></RowActionButton>}
      {handlers.onReject && <RowActionButton tone="danger" label="Reject" disabled={!row.can.reject} className="disabled:opacity-50" onClick={() => handlers.onReject!(row)}><CircleX /></RowActionButton>}
      {handlers.onRequestAgain && <RowActionButton label="Request again" title={row.can.request_again ? 'Request again: the employee uploads a new file' : 'Only a rejected document can be requested again'} disabled={!row.can.request_again} className="disabled:opacity-40" onClick={() => handlers.onRequestAgain!(row)}><RotateCcw /></RowActionButton>}
      {handlers.onDelete && <RowActionButton label="Delete" disabled={!row.can.delete} className="disabled:opacity-40" onClick={() => handlers.onDelete!(row)}><Trash2 /></RowActionButton>}
    </>
  );

  return (
    <ListPage<Row>
      title={tab.title} embedded
      searchText={list.searchText} onSearch={list.setSearchText} searchPlaceholder="Search request or employee" onOpenFilter={() => list.setFilterOpen(true)} filters={chips} onRemoveFilter={list.removeFilter} onClearFilters={() => list.setFilters({})}
      toolbar={<BulkActionsMenu actions={[
        allowed.approve && {
          label: 'Bulk Approve Requests', icon: <SquareCheck className="size-4" />, disabled: !picked.length,
          onSelect: () => (picked.length ? setConfirm({
            message: `Approve ${plural(picked.length, 'selected document')}?`, label: 'Approve',
            run: () => mutations.bulkApprove.mutateAsync(picked.map((documentRequestItem) => documentRequestItem.id)).then(bulkDone('approved')),
          }) : needSelection()),
        },
        allowed.approve && { label: 'Bulk Reject Requests', icon: <SquareX className="size-4" />, tone: 'danger', disabled: !picked.length, onSelect: () => (picked.length ? setRejecting(picked) : needSelection()) },
        allowed.delete && {
          label: 'Bulk Delete Requests', icon: <Trash2 className="size-4" />, tone: 'danger', disabled: !picked.length,
          onSelect: () => {
            const documentRequestItems = picked.filter((documentRequestItem) => documentRequestItem.can.delete);
            if (!documentRequestItems.length) return needSelection();
            setConfirm({ message: `Delete ${plural(documentRequestItems.length, 'selected document')}?`, label: 'Delete', run: () => mutations.removeItems.mutateAsync(documentRequestItems.map((documentRequestItem) => documentRequestItem.id)).then((result) => { clear(); return `${plural(result, 'document')} deleted.`; }) });
          },
        },
      ]} />}
      createLabel="Create" onCreate={allowed.create ? () => setForm({ mode: 'create' }) : undefined}
      tabs={<p className="mx-1 mt-1 mb-2 text-xs text-text-soft">{tab.description}</p>}
      quickFilters={<QuickFilters label="Status" items={STATUS_CHIPS} values={{ status: list.filters.status }} onToggle={(_key, value) => list.toggleStatus(value)} />}
      selectionBar={<SelectionBar total={sel.ids.length} selected={picked.length} onSelectAll={sel.toggleAll} onClear={clear} />}
      rows={rows} loading={query.isLoading} error={query.error} onRetry={() => void query.refetch()}
      primaryColumn={primaryColumn} columns={columns}
      selection={{ selected: sel.selected, onToggle: sel.toggle, onTogglePage: sel.toggleAll, label: (row) => row.employee.name }}
      rowAccent={(row) => DOCUMENT_STATUS_STYLE[documentStatus(row)].edge}
      groupBy={(row) => ({ key: String(row.request.id), label: row.request.description ? `${row.request.title} — ${row.request.description}` : row.request.title, actions: groupActions(row.request).length ? requestActions(row.request) : undefined })}
      expandAll={!!list.search} rowActions={actions} actionsWidth={210} onRowClick={setViewing} maxHeight="calc(100dvh - 360px)"
      emptyTitle={list.search || chips.length ? 'No document requests match' : 'No records available at the moment'}
    >
      {shownItem && requestOf(shownItem) && (
        <RecordDetailDialog size="lg" layout="compact" onClose={() => setViewing(null)}
          nav={{ ids: rows.map((row) => row.id), current: shownItem.id, onNavigate: (id) => setViewing(rows.find((row) => row.id === id) ?? null) }}
          {...documentItemDetail(shownItem, requestOf(shownItem)!, handlers)}>
          <DocumentPreview item={shownItem} />
        </RecordDetailDialog>
      )}
      <DocumentRequestFormDialog target={form} onClose={() => setForm(null)} />
      <DocumentUploadDialog item={latest(uploading)} request={requestOf(uploading)} onClose={() => setUploading(null)} />
      <ActionDialog open={!!rejecting} message={rejectPrompt(rejecting?.length ?? 0, 'document').message} confirmLabel="Reject" tone="danger" reason={{ label: 'Reject Reason' }} busy={busy}
        title={rejecting?.length === 1 ? `Reject ${rejecting[0]!.employee.name}'s document` : `Reject ${plural(rejecting?.length ?? 0, 'document')}`}
        onOpenChange={(open) => !open && setRejecting(null)}
        onConfirm={(reason) => {
          const list = rejecting ?? [];
          const one = list.length === 1 ? list[0]! : null;
          run(() => (one
            ? mutations.reject.mutateAsync({ id: one.id, reason, version: one.version }).then(() => (one.status === 'approved' ? 'Document rejected and removed from the profile.' : 'Document rejected.'))
            : mutations.bulkReject.mutateAsync({ ids: list.map((documentRequestItem) => documentRequestItem.id), reason }).then(bulkDone('rejected'))), () => setRejecting(null));
        }} />
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title={`Filter ${tab.title}`} sections={sections} values={list.filters}
        onApply={(filterValues) => { list.setFilters(filterValues); list.setFilterOpen(false); }} />
      <ActionDialog open={!!confirm} message={confirm?.message ?? ''} confirmLabel={confirm?.label} busy={busy}
        onConfirm={() => confirm && run(confirm.run)} onOpenChange={(currentOpen) => !currentOpen && !busy && setConfirm(null)} />
      <DeleteConfirmationDialog open={!!groupDeleting} busy={busy} loading={groupUsageLoading}
        recordLabel={groupUsage?.record_label ?? groupDeleting?.title ?? ''} blocked={groupUsage?.blocked ?? []} related={groupUsage?.related ?? []} blockedHint={groupUsage?.blocked_hint}
        onOpenChange={(currentOpen) => !currentOpen && !busy && setGroupDeleting(null)}
        onConfirm={() => { if (!groupDeleting) return; setBusy(true); void mutations.remove.mutateAsync([groupDeleting.id]).then(() => toast.success('Document request deleted.')).catch((error: Error) => toast.error(error.message)).finally(() => { setBusy(false); setGroupDeleting(null); }); }} />
    </ListPage>
  );
}
