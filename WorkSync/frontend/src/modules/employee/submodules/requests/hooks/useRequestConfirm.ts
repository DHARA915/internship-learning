import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { plural } from '@/utils/plural';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';

type Decision = 'approve' | 'reject';
type Person = { id: number; status: string; employee: { name: string } };
export type RequestConfirm<Row> = { kind: string; ids: number[]; message: string; row?: Row } | null;

interface Options<Row> {
  /** e.g. "shift request"; `putBack` e.g. "shift" (what rejecting an approved request restores). */
  noun: string;
  putBack: string;
  remove: (ids: number[]) => Promise<number>;
  approve: (id: number) => Promise<unknown>;
  reject: (id: number) => Promise<unknown>;
  bulk: (action: Decision, ids: number[]) => Promise<{ done: number; skipped: number }>;
  /** Extra one-row kinds (e.g. swap accept / decline): confirm label and the action, which returns its success toast. */
  extra?: Record<string, { label: string; run: (row: Row) => Promise<string> }>;
  /** After a bulk action: clear the selection, close the details if they showed one of `ids`. */
  onBulkDone: (ids: number[]) => void;
  /**
   * What deleting these ids would take with them (their comments): when given, the delete confirmation becomes the
   * shared `DeleteConfirmationDialog` (dependency breakdown + three acknowledgements) instead of the plain `ActionDialog`.
   */
  deleteUsage?: (ids: number[]) => Promise<DeleteUsage>;
}

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Approve / reject / delete (one request or the selected ones), each after a confirm, with Horilla's messages and toasts.
 * Returns the openers and the props for ActionDialog.
 */
export function useRequestConfirm<Row extends Person>(options: Options<Row>) {
  const [confirm, setConfirm] = useState<RequestConfirm<Row>>(null);
  const [busy, setBusy] = useState(false);
  const [usage, setUsage] = useState<DeleteUsage | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const needSelection = () => toast.info('Select at least one request first.');
  const deleteMessage = (count: number) => (count === 1 ? `Are you sure you want to delete this ${options.noun}? This cannot be undone.` : `Are you sure you want to delete these ${count} ${options.noun}s? This cannot be undone.`);

  useEffect(() => {
    if (confirm?.kind !== 'delete' || !options.deleteUsage) return;
    setUsage(null);
    setUsageLoading(true);
    options.deleteUsage(confirm.ids).then(setUsage).finally(() => setUsageLoading(false));
  }, [confirm]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = () => {
    if (!confirm) return;
    const one = confirm.row;
    const extra = options.extra?.[confirm.kind];
    const done: Promise<unknown> = confirm.kind === 'delete'
      ? options.remove(confirm.ids).then((result) => toast.success(result === 1 ? `${cap(options.noun)} deleted.` : `${plural(result, options.noun)} deleted.`))
      : one && extra ? extra.run(one).then((msg) => toast.success(msg))
      : one && confirm.kind === 'approve' ? options.approve(one.id).then(() => toast.success(`${cap(options.noun)} approved.`))
      : one ? options.reject(one.id).then(() => toast.success(one.status === 'approved' ? `${cap(options.noun)} rejected and the ${options.putBack} was put back.` : `${cap(options.noun)} rejected.`))
      : options.bulk(confirm.kind as Decision, confirm.ids).then(({ done: currentDone, skipped }) => {
        if (currentDone) toast.success(`${plural(currentDone, options.noun)} ${confirm.kind === 'approve' ? 'approved' : 'rejected'}.`);
        if (skipped) toast.warning(`${skipped} request${skipped === 1 ? ' was' : 's were'} skipped (not allowed or already decided).`);
      });
    setBusy(true);
    void done
      .then(() => { if (!one) options.onBulkDone(confirm.ids); })
      .catch((error: Error) => toast.error(error.message))
      .finally(() => { setBusy(false); setConfirm(null); });
  };

  return {
    open: setConfirm,
    approve: (row: Row) => setConfirm({ kind: 'approve', ids: [row.id], row: row, message: `Approve ${row.employee.name}'s ${options.noun}?` }),
    reject: (row: Row) => setConfirm({
      kind: 'reject', ids: [row.id], row: row,
      message: row.status === 'approved' ? `Reject ${row.employee.name}'s approved ${options.noun}? The previous ${options.putBack} will be put back.` : `Reject ${row.employee.name}'s ${options.noun}?`,
    }),
    del: (row: Row) => setConfirm({ kind: 'delete', ids: [row.id], message: deleteMessage(1) }),
    /** Actions menu: approve / reject the selected requests (the server skips the ones not allowed). */
    bulkDecide: (kind: Decision, ids: number[]) => (ids.length
      ? setConfirm({ kind, ids, message: `${kind === 'approve' ? 'Approve' : 'Reject'} the ${ids.length} selected ${options.noun}${ids.length === 1 ? '' : 's'}?` })
      : needSelection()),
    /** Actions menu: delete the selected requests that can be deleted. */
    bulkDelete: (picked: Row[], canDelete: (row: Row) => boolean) => {
      const ids = picked.filter(canDelete).map((row) => row.id);
      if (ids.length) setConfirm({ kind: 'delete', ids, message: deleteMessage(ids.length) });
      else if (picked.length) toast.info('Approved requests can’t be deleted. Reject them first.');
      else needSelection();
    },
    /** True while the open dialog is a delete whose dependency breakdown should show (`deleteUsageDialog`, not `dialog`). */
    isDeleteUsage: confirm?.kind === 'delete' && !!options.deleteUsage,
    dialog: {
      open: !!confirm,
      onOpenChange: (enabled: boolean) => { if (!enabled) setConfirm(null); },
      busy,
      message: confirm?.message ?? '',
      confirmLabel: confirm ? (options.extra?.[confirm.kind]?.label ?? { approve: 'Approve', reject: 'Reject', delete: 'Delete' }[confirm.kind as 'approve' | 'reject' | 'delete']) : undefined,
      onConfirm: run,
    },
    /** Props for `DeleteConfirmationDialog`, used only while `isDeleteUsage` is true. */
    deleteUsageDialog: {
      open: !!confirm,
      onOpenChange: (enabled: boolean) => { if (!enabled) setConfirm(null); },
      busy,
      loading: usageLoading,
      recordLabel: usage?.record_label ?? '',
      blocked: usage?.blocked ?? [],
      related: usage?.related ?? [],
      blockedHint: usage?.blocked_hint,
      onConfirm: run,
    },
  };
}
