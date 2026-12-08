import { useState } from 'react';
import { toast } from 'sonner';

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
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Approve / reject / delete (one request or the selected ones), each after a confirm, with Horilla's messages and toasts.
 * Returns the openers and the props for ConfirmDialog.
 */
export function useRequestConfirm<Row extends Person>(o: Options<Row>) {
  const [confirm, setConfirm] = useState<RequestConfirm<Row>>(null);
  const [busy, setBusy] = useState(false);
  const needSelection = () => toast.info('Select at least one request first.');
  const deleteMessage = (n: number) => (n === 1 ? `Are you sure you want to delete this ${o.noun}?` : `Are you sure you want to delete these ${n} ${o.noun}s?`);

  const run = () => {
    if (!confirm) return;
    const one = confirm.row;
    const extra = o.extra?.[confirm.kind];
    const done: Promise<unknown> = confirm.kind === 'delete'
      ? o.remove(confirm.ids).then((n) => toast.success(n === 1 ? `${cap(o.noun)} deleted.` : `${plural(n, o.noun)} deleted.`))
      : one && extra ? extra.run(one).then((msg) => toast.success(msg))
      : one && confirm.kind === 'approve' ? o.approve(one.id).then(() => toast.success(`${cap(o.noun)} approved.`))
      : one ? o.reject(one.id).then(() => toast.success(one.status === 'approved' ? `${cap(o.noun)} rejected and the ${o.putBack} was put back.` : `${cap(o.noun)} rejected.`))
      : o.bulk(confirm.kind as Decision, confirm.ids).then(({ done: n, skipped }) => {
        if (n) toast.success(`${plural(n, o.noun)} ${confirm.kind === 'approve' ? 'approved' : 'rejected'}.`);
        if (skipped) toast.warning(`${skipped} request${skipped === 1 ? ' was' : 's were'} skipped (not allowed or already decided).`);
      });
    setBusy(true);
    void done
      .then(() => { if (!one) o.onBulkDone(confirm.ids); })
      .catch((e: Error) => toast.error(e.message))
      .finally(() => { setBusy(false); setConfirm(null); });
  };

  return {
    open: setConfirm,
    approve: (r: Row) => setConfirm({ kind: 'approve', ids: [r.id], row: r, message: `Approve ${r.employee.name}'s ${o.noun}?` }),
    reject: (r: Row) => setConfirm({
      kind: 'reject', ids: [r.id], row: r,
      message: r.status === 'approved' ? `Reject ${r.employee.name}'s approved ${o.noun}? The previous ${o.putBack} will be put back.` : `Reject ${r.employee.name}'s ${o.noun}?`,
    }),
    del: (r: Row) => setConfirm({ kind: 'delete', ids: [r.id], message: deleteMessage(1) }),
    /** Actions menu: approve / reject the selected requests (the server skips the ones not allowed). */
    bulkDecide: (kind: Decision, ids: number[]) => (ids.length
      ? setConfirm({ kind, ids, message: `${kind === 'approve' ? 'Approve' : 'Reject'} the ${ids.length} selected ${o.noun}${ids.length === 1 ? '' : 's'}?` })
      : needSelection()),
    /** Actions menu: delete the selected requests that can be deleted. */
    bulkDelete: (picked: Row[], canDelete: (r: Row) => boolean) => {
      const ids = picked.filter(canDelete).map((row) => row.id);
      if (ids.length) setConfirm({ kind: 'delete', ids, message: deleteMessage(ids.length) });
      else if (picked.length) toast.info('Approved requests can’t be deleted. Reject them first.');
      else needSelection();
    },
    dialog: {
      open: !!confirm,
      onOpenChange: (v: boolean) => { if (!v) setConfirm(null); },
      busy,
      message: confirm?.message ?? '',
      confirmLabel: confirm ? (o.extra?.[confirm.kind]?.label ?? { approve: 'Approve', reject: 'Reject' }[confirm.kind]) : undefined,
      onConfirm: run,
    },
  };
}
