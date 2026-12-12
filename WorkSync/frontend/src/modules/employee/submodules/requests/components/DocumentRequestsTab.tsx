import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ActionDialog } from '@/components/common/ActionDialog';
import { SelectionBar } from '@/components/common/SelectionBar';
import { EmptyState } from '@/components/common/EmptyState';
import { AppliedFilters, FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useDocumentRequestMutations, useDocumentRequests } from '@/hooks/queries/employee/useDocumentRequests';
import type { RequestTabConfig } from '../constants/requests.tabs';
import { DOCUMENT_STATUS_ORDER, DOCUMENT_STATUS_STYLE, statusParams } from '../constants/documentRequest.status';
import { documentRequestFilterSections } from '../constants/documentRequest.filters';
import type { DocumentRequest, DocumentRequestItem, DocumentRequestListParams } from '../types/documentRequest.types';
import { useRequestList } from '../hooks/useRequestList';
import { RequestToolbar } from './RequestToolbar';
import { QuickFilters } from '@/components/common/QuickFilters';
import { statusQuickFilters } from '../constants/statusChips';
import { DocumentGroupTable, type DocumentItemHandlers } from './DocumentGroupTable';
import { DocumentRequestFormDialog, type DocumentRequestFormTarget } from './DocumentRequestFormDialog';
import { DocumentUploadDialog } from './DocumentUploadDialog';
import { DocumentItemDialog } from './DocumentItemDialog';
import { rejectPrompt } from '@/components/common/actionText';
import { plural } from '@/utils/plural';

const STATUS_CHIPS = statusQuickFilters(DOCUMENT_STATUS_ORDER, DOCUMENT_STATUS_STYLE);
const documentRequestPermissions = PERMISSIONS.documentRequest;
type Item = DocumentRequestItem;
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

  const list = useRequestList<'created'>('created');
  const { status, request_ids: requestIds, ...work } = list.serverFilters;
  const params: DocumentRequestListParams = { ...work, ...statusParams(status), request_ids: requestIds || undefined };
  const query = useDocumentRequests(params);
  const groups = useMemo(() => query.data ?? [], [query.data]);
  // Every request the user can see (not narrowed by the filters), for the Document Request filter.
  const { data: allRequests } = useDocumentRequests({}, list.filterOpen);
  const sections = useMemo(() => documentRequestFilterSections(lookups, allRequests ?? []), [lookups, allRequests]);
  const chips = describeFilters(sections, list.filters);

  // Open accordions: the first one starts open (Horilla).
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (!opened && groups[0]) { setOpen(new Set([groups[0].id])); setOpened(true); }
  }, [groups, opened]);
  const toggleOpen = (id: number) => setOpen((previousOpen) => { const updated = new Set(previousOpen); if (updated.has(id)) updated.delete(id); else updated.add(id); return updated; });

  // Search: titles while all are collapsed, otherwise employee names inside the open ones.
  const queryBuilder = list.search;
  const shown = useMemo(() => {
    if (!queryBuilder) return groups;
    if (!groups.some((group) => open.has(group.id))) return groups.filter((group) => has(group.title, queryBuilder));
    return groups.map((group) => (open.has(group.id) ? { ...group, items: group.items.filter((documentRequestItem) => has(documentRequestItem.employee.name, queryBuilder) || has(documentRequestItem.employee.badge_id ?? '', queryBuilder)) } : group));
  }, [groups, open, queryBuilder]);
  const openItems = useMemo(() => shown.filter((documentRequest) => open.has(documentRequest.id)).flatMap((documentRequest) => documentRequest.items), [shown, open]);
  const allItems = useMemo(() => shown.flatMap((documentRequest) => documentRequest.items), [shown]);
  const requestOf = (documentRequestItem: Item | null) => (documentRequestItem ? groups.find((group) => group.id === documentRequestItem.document_request_id) : undefined);
  const latest = (currentDocumentRequestItem: Item | null) => (currentDocumentRequestItem ? (requestOf(currentDocumentRequestItem)?.items.find((documentRequestItem) => documentRequestItem.id === currentDocumentRequestItem.id) ?? null) : null);

  // Selection (documents), kept to those still listed.
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const picked = allItems.filter((allItem) => selected.has(allItem.id));
  const toggleItem = (id: number) => setSelected((previousSelected) => { const updated = new Set(previousSelected); if (updated.has(id)) updated.delete(id); else updated.add(id); return updated; });
  const setMany = (ids: number[], enabled: boolean) => setSelected((previousSelected) => { const updated = new Set(previousSelected); ids.forEach((id) => (enabled ? updated.add(id) : updated.delete(id))); return updated; });
  const toggleGroup = (documentRequest: DocumentRequest) => { const ids = documentRequest.items.map((documentRequestItem) => documentRequestItem.id); setMany(ids, !ids.every((id) => selected.has(id))); };
  const toggleAll = () => setMany(allItems.map((allItem) => allItem.id), !allItems.every((allItem) => selected.has(allItem.id)));
  const clear = () => setSelected(new Set());

  // Dialogs.
  const [form, setForm] = useState<DocumentRequestFormTarget>(null);
  const [viewing, setViewing] = useState<Item | null>(null);
  const [uploading, setUploading] = useState<Item | null>(null);
  const [rejecting, setRejecting] = useState<Item[] | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);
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

  const handlers: DocumentItemHandlers & { onRemoveFile?: (documentRequestItem: Item) => void } = {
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
      label: 'Delete', tone: 'danger' as const, onSelect: () => setConfirm({
        message: `Delete "${documentRequest.title}" and its ${plural(documentRequest.items.length, 'document')}? Approved copies stay in the employees' profiles.`, label: 'Delete',
        run: () => mutations.remove.mutateAsync([documentRequest.id]).then(() => 'Document request deleted.'),
      }),
    }] : []),
  ];
  const needSelection = () => toast.info('Select at least one document first.');

  return (
    <section aria-label={tab.title} className="overflow-hidden rounded-md border border-border">
      <RequestToolbar title={tab.title} search={list.searchText} onSearch={list.setSearchText} filterCount={chips.length} onFilter={() => list.setFilterOpen(true)}
        onCreate={allowed.create ? () => setForm({ mode: 'create' }) : undefined}
        bulk={{
          selectedCount: picked.length,
          labels: { approve: 'Bulk Approve Requests', reject: 'Bulk Reject Requests', delete: 'Bulk Delete Requests' },
          onApprove: allowed.approve ? () => (picked.length ? setConfirm({
            message: `Approve ${plural(picked.length, 'selected document')}?`, label: 'Approve',
            run: () => mutations.bulkApprove.mutateAsync(picked.map((documentRequestItem) => documentRequestItem.id)).then(bulkDone('approved')),
          }) : needSelection()) : undefined,
          onReject: allowed.approve ? () => (picked.length ? setRejecting(picked) : needSelection()) : undefined,
          onDelete: allowed.delete ? () => {
            const documentRequestItems = picked.filter((documentRequestItem) => documentRequestItem.can.delete);
            if (!documentRequestItems.length) return needSelection();
            setConfirm({ message: `Delete ${plural(documentRequestItems.length, 'selected document')}?`, label: 'Delete', run: () => mutations.removeItems.mutateAsync(documentRequestItems.map((documentRequestItem) => documentRequestItem.id)).then((result) => { clear(); return `${plural(result, 'document')} deleted.`; }) });
          } : undefined,
        }} />
      <div className="p-2 sm:px-2.5">
        <p className="mx-1 mt-1 mb-2 text-xs text-text-soft">
          {tab.description} {queryBuilder && (open.size ? 'Searching employees in the open requests.' : 'Searching request titles.')}
        </p>
        <div className="mx-1 mb-3 flex flex-wrap items-center justify-between gap-2">
          <SelectionBar total={allItems.length} selected={picked.length} onSelectAll={toggleAll} onClear={clear} />
          <QuickFilters label="Status" items={STATUS_CHIPS} values={{ status: list.filters.status }} onToggle={(_key, value) => list.toggleStatus(value)} />
        </div>
        <AppliedFilters items={chips} onRemove={list.removeFilter} onClearAll={() => list.setFilters({})} />
        {query.error
          ? <EmptyState title={query.error.message}><Button variant="link" onClick={() => void query.refetch()}>Retry</Button></EmptyState>
          : (
            <DocumentGroupTable groups={shown} loading={query.isLoading}
              empty={<EmptyState title={queryBuilder || chips.length ? 'No document requests match' : 'No records available at the moment'} />}
              open={open} onToggleOpen={toggleOpen} onExpandAll={() => setOpen(new Set(shown.map((documentRequest) => documentRequest.id)))} onCollapseAll={() => setOpen(new Set())}
              selected={selected} onToggleItem={toggleItem} onToggleGroup={toggleGroup} onToggleAll={toggleAll}
              onRowClick={setViewing} groupActions={groupActions} handlers={handlers} />
          )}
      </div>

      <DocumentItemDialog item={shownItem} request={requestOf(shownItem)} items={openItems.length ? openItems : allItems} onNavigate={setViewing} onClose={() => setViewing(null)} {...handlers} />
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
    </section>
  );
}
