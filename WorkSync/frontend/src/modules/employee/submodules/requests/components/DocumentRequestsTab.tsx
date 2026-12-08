import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { SelectionBar } from '@/components/common/SelectionBar';
import { EmptyState } from '@/components/common/EmptyState';
import { AppliedFilters, FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useDocumentRequestMutations, useDocumentRequests } from '@/hooks/queries/employee/useDocumentRequests';
import type { RequestTabConfig } from '../constants/requests.tabs';
import { DOCUMENT_STATUS_ORDER, DOCUMENT_STATUS_STYLE, statusParams } from '../constants/documentRequest.status';
import { documentRequestFilterSections } from '../constants/documentRequest.filters';
import type { DocumentRequest, DocumentRequestItem, DocumentRequestListParams } from '../types/documentRequest.types';
import { useRequestList } from '../hooks/useRequestList';
import { RequestToolbar } from './RequestToolbar';
import { StatusLegend } from './StatusLegend';
import { DocumentGroupTable, type DocumentItemHandlers } from './DocumentGroupTable';
import { DocumentRequestFormDialog, type DocumentRequestFormTarget } from './DocumentRequestFormDialog';
import { DocumentUploadDialog } from './DocumentUploadDialog';
import { DocumentItemDialog } from './DocumentItemDialog';
import { DocumentRejectDialog } from './DocumentRejectDialog';

const P = PERMISSIONS.documentRequest;
type Item = DocumentRequestItem;
type Confirm = { message: string; label: string; run: () => Promise<string> } | null;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const has = (text: string, q: string) => text.toLowerCase().includes(q.toLowerCase());

/**
 * Employee → Requests → Document Requests (Horilla): one accordion per requested document, each employee's document
 * inside. HR creates / edits / deletes requests and approves or rejects documents; employees upload, change or remove
 * their own until it is decided. Search: with every accordion collapsed it matches request titles, otherwise the
 * employees inside the open accordions. What each row allows comes from the server (`can`).
 */
export function DocumentRequestsTab({ tab }: { tab: RequestTabConfig }) {
  const { can, scopeOf, employeeId } = usePermission();
  const allowed = { create: can(P.create), upload: can(P.upload), approve: can(P.approve), delete: can(P.delete) && scopeOf(P.delete) !== 'own' };
  const { data: lookups } = useEmployeeLookups();
  const m = useDocumentRequestMutations();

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
  const toggleOpen = (id: number) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  // Search: titles while all are collapsed, otherwise employee names inside the open ones.
  const q = list.search;
  const shown = useMemo(() => {
    if (!q) return groups;
    if (!groups.some((group) => open.has(group.id))) return groups.filter((group) => has(group.title, q));
    return groups.map((group) => (open.has(group.id) ? { ...group, items: group.items.filter((documentRequestItem) => has(documentRequestItem.employee.name, q) || has(documentRequestItem.employee.badge_id ?? '', q)) } : group));
  }, [groups, open, q]);
  const openItems = useMemo(() => shown.filter((documentRequest) => open.has(documentRequest.id)).flatMap((documentRequest) => documentRequest.items), [shown, open]);
  const allItems = useMemo(() => shown.flatMap((documentRequest) => documentRequest.items), [shown]);
  const requestOf = (i: Item | null) => (i ? groups.find((group) => group.id === i.document_request_id) : undefined);
  const latest = (i: Item | null) => (i ? (requestOf(i)?.items.find((documentRequestItem) => documentRequestItem.id === i.id) ?? null) : null);

  // Selection (documents), kept to those still listed.
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const picked = allItems.filter((allItem) => selected.has(allItem.id));
  const toggleItem = (id: number) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const setMany = (ids: number[], on: boolean) => setSelected((s) => { const n = new Set(s); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  const toggleGroup = (g: DocumentRequest) => { const ids = g.items.map((documentRequestItem) => documentRequestItem.id); setMany(ids, !ids.every((id) => selected.has(id))); };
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
      .catch((e: Error) => toast.error(e.message))
      .finally(() => { setBusy(false); setConfirm(null); });
  };
  const bulkDone = (verb: string) => ({ done, skipped }: { done: number; skipped: number }) => {
    if (skipped) toast.warning(`${plural(skipped, 'document')} skipped (not allowed, no file or already decided).`);
    clear();
    return `${plural(done, 'document')} ${verb}.`;
  };

  const handlers: DocumentItemHandlers & { onRemoveFile?: (i: Item) => void } = {
    isOwn: (i) => employeeId !== null && i.employee.id === employeeId,
    onUpload: allowed.upload ? setUploading : undefined,
    onRemoveFile: allowed.upload ? (i) => setConfirm({
      message: `Remove the uploaded file of ${i.employee.name}?`, label: 'Remove',
      run: () => m.removeFile.mutateAsync({ id: i.id, version: i.version }).then(() => 'File removed.'),
    }) : undefined,
    onApprove: allowed.approve ? (i) => setConfirm({
      message: `Approve ${i.employee.name}'s document? It will also be listed in their profile.`, label: 'Approve',
      run: () => m.approve.mutateAsync({ id: i.id, version: i.version }).then(() => 'Document approved.'),
    }) : undefined,
    onReject: allowed.approve ? (i) => setRejecting([i]) : undefined,
    onRequestAgain: allowed.approve ? (i) => setConfirm({
      message: `Ask ${i.employee.name} to upload this document again? The rejected file will be removed; the reject reason stays so they know what to fix.`, label: 'Request Again',
      run: () => m.requestAgain.mutateAsync({ id: i.id, version: i.version }).then(() => `${i.employee.name} can now upload the document again.`),
    }) : undefined,
    onDelete: allowed.delete ? (i) => setConfirm({
      message: `Remove ${i.employee.name} from this document request?${i.status === 'approved' ? ' The approved copy stays in their profile.' : ''}`, label: 'Delete',
      run: () => m.removeItems.mutateAsync([i.id]).then(() => { if (viewing?.id === i.id) setViewing(null); return 'Document deleted.'; }),
    }) : undefined,
  };
  const groupActions = (g: DocumentRequest) => [
    ...(g.can.edit ? [{ label: 'Edit', onSelect: () => setForm({ mode: 'edit', row: g }) }] : []),
    ...(g.can.delete ? [{
      label: 'Delete', tone: 'danger' as const, onSelect: () => setConfirm({
        message: `Delete "${g.title}" and its ${plural(g.items.length, 'document')}? Approved copies stay in the employees' profiles.`, label: 'Delete',
        run: () => m.remove.mutateAsync([g.id]).then(() => 'Document request deleted.'),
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
            run: () => m.bulkApprove.mutateAsync(picked.map((documentRequestItem) => documentRequestItem.id)).then(bulkDone('approved')),
          }) : needSelection()) : undefined,
          onReject: allowed.approve ? () => (picked.length ? setRejecting(picked) : needSelection()) : undefined,
          onDelete: allowed.delete ? () => {
            const ok = picked.filter((documentRequestItem) => documentRequestItem.can.delete);
            if (!ok.length) return needSelection();
            setConfirm({ message: `Delete ${plural(ok.length, 'selected document')}?`, label: 'Delete', run: () => m.removeItems.mutateAsync(ok.map((documentRequestItem) => documentRequestItem.id)).then((n) => { clear(); return `${plural(n, 'document')} deleted.`; }) });
          } : undefined,
        }} />
      <div className="p-2 sm:px-2.5">
        <p className="mx-1 mt-1 mb-2 text-xs text-text-soft">
          {tab.description} {q && (open.size ? 'Searching employees in the open requests.' : 'Searching request titles.')}
        </p>
        <div className="mx-1 mb-3 flex flex-wrap items-center justify-between gap-2">
          <SelectionBar total={allItems.length} selected={picked.length} onSelectAll={toggleAll} onClear={clear} />
          <StatusLegend order={DOCUMENT_STATUS_ORDER} styles={DOCUMENT_STATUS_STYLE} active={list.filters.status} onToggle={list.toggleStatus} />
        </div>
        <AppliedFilters items={chips} onRemove={list.removeFilter} onClearAll={() => list.setFilters({})} />
        {query.error
          ? <EmptyState title={query.error.message}><Button variant="link" onClick={() => void query.refetch()}>Retry</Button></EmptyState>
          : (
            <DocumentGroupTable groups={shown} loading={query.isLoading}
              empty={<EmptyState title={q || chips.length ? 'No document requests match' : 'No records available at the moment'} />}
              open={open} onToggleOpen={toggleOpen} onExpandAll={() => setOpen(new Set(shown.map((documentRequest) => documentRequest.id)))} onCollapseAll={() => setOpen(new Set())}
              selected={selected} onToggleItem={toggleItem} onToggleGroup={toggleGroup} onToggleAll={toggleAll}
              onRowClick={setViewing} groupActions={groupActions} handlers={handlers} />
          )}
      </div>

      <DocumentItemDialog item={shownItem} request={requestOf(shownItem)} items={openItems.length ? openItems : allItems} onNavigate={setViewing} onClose={() => setViewing(null)} {...handlers} />
      <DocumentRequestFormDialog target={form} onClose={() => setForm(null)} />
      <DocumentUploadDialog item={latest(uploading)} request={requestOf(uploading)} onClose={() => setUploading(null)} />
      <DocumentRejectDialog open={!!rejecting} busy={busy}
        title={rejecting?.length === 1 ? `Reject ${rejecting[0]!.employee.name}'s document` : `Reject ${plural(rejecting?.length ?? 0, 'document')}`}
        onClose={() => setRejecting(null)}
        onSubmit={(reason) => {
          const list = rejecting ?? [];
          const one = list.length === 1 ? list[0]! : null;
          run(() => (one
            ? m.reject.mutateAsync({ id: one.id, reason, version: one.version }).then(() => (one.status === 'approved' ? 'Document rejected and removed from the profile.' : 'Document rejected.'))
            : m.bulkReject.mutateAsync({ ids: list.map((documentRequestItem) => documentRequestItem.id), reason }).then(bulkDone('rejected'))), () => setRejecting(null));
        }} />
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title={`Filter ${tab.title}`} sections={sections} values={list.filters}
        onApply={(v) => { list.setFilters(v); list.setFilterOpen(false); }} />
      <ConfirmDialog open={!!confirm} message={confirm?.message ?? ''} confirmLabel={confirm?.label} busy={busy}
        onConfirm={() => confirm && run(confirm.run)} onOpenChange={(o) => !o && !busy && setConfirm(null)} />
    </section>
  );
}
