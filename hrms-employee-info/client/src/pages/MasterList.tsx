import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, qs, ApiError } from '@/lib/api';
import { useApp } from '@/context';
import { formatDateTime } from '@/lib/fields';
import type { MasterRecord } from '@/lib/types';
import Icon from '@/components/Icon';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { FormRow, Input, Select } from '@/components/ui/Field';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { SearchBox } from '@/components/ui/SearchBox';
import { RowActions, Table, Td, Th, Tr } from '@/components/ui/Table';

export type MasterKind = 'departments' | 'designations' | 'locations';
const LABELS: Record<MasterKind, string> = { departments: 'Department', designations: 'Designation', locations: 'Location' };

/** Department / Designation / Location list with create, edit and delete. */
export default function MasterList({ kind }: { kind: MasterKind }) {
  const label = LABELS[kind];
  const isDept = kind === 'departments';
  const { toast, refreshLookups } = useApp();
  const [rows, setRows] = useState<MasterRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<MasterRecord> | null>(null);
  const [confirm, setConfirm] = useState<MasterRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await api.get<MasterRecord[]>(`/${kind}${qs({ search })}`)); }
    catch (e) { toast((e as Error).message, 'error'); }
    finally { setLoading(false); }
  }, [kind, search, toast]);

  useEffect(() => { const t = setTimeout(() => void load(), 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => { setSearch(''); setEditing(null); setConfirm(null); }, [kind]);

  const doDelete = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      await api.del(`/${kind}/${confirm.id}`);
      toast(`${label} deleted successfully.`);
      void refreshLookups();
      void load();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally { setBusy(false); setConfirm(null); }
  };

  const cols = isDept ? 7 : 6;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">{label}s</h1>
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox placeholder="Search" value={search} onChange={setSearch} />
          <Button onClick={() => setEditing({})}><Icon name="plusSquare" size={16} /> Create</Button>
        </div>
      </div>

      <Card look="list">
        <Table>
          <thead>
            <tr>
              <Th>{label}</Th>
              {isDept && <Th>Parent Department</Th>}
              <Th>Mail Alias</Th>
              <Th>Employees</Th>
              <Th>Modified By</Th>
              <Th>Modified Time</Th>
              <Th pin="right" className="w-[90px] text-center">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {loading && !rows.length && <Empty cols={cols}>Loading…</Empty>}
            {!loading && !rows.length && <Empty cols={cols}>No records found</Empty>}
            {rows.map((r) => (
              <Tr key={r.id} interactive onClick={() => setEditing(r)}>
                <Td className="font-medium text-ink">{r.name}</Td>
                {isDept && <Td>{r.parent_name ?? <span className="text-ink-muted">None</span>}</Td>}
                <Td>{r.mail_alias ?? <span className="text-ink-muted">None</span>}</Td>
                <Td>{r.employee_count}</Td>
                <Td>{r.modified_by}</Td>
                <Td>{formatDateTime(r.modified_time)}</Td>
                <Td pin="right" className="w-[90px]" onClick={(e) => e.stopPropagation()}>
                  <RowActions>
                    <Button variant="icon" size="row" title="Edit" aria-label={`Edit ${r.name}`} onClick={() => setEditing(r)}><Icon name="edit" size={15} /></Button>
                    <Button variant="iconDanger" size="row" title="Delete" aria-label={`Delete ${r.name}`} onClick={() => setConfirm(r)}><Icon name="trash" size={15} /></Button>
                  </RowActions>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </Card>

      {editing && (
        <MasterForm kind={kind} label={label} record={editing} all={rows}
          onClose={() => setEditing(null)}
          onSaved={(isNew) => {
            setEditing(null); toast(isNew ? `${label} created successfully.` : `${label} updated successfully.`);
            void refreshLookups(); void load();
          }} />
      )}
      {confirm && (
        <ConfirmDialog
          message={confirm.employee_count > 0
            ? `"${confirm.name}" is assigned to ${confirm.employee_count} employee(s). Reassign them before deleting.`
            : `Do you want to delete "${confirm.name}"? This action cannot be undone.`}
          confirmLabel={confirm.employee_count > 0 ? 'Try Delete' : 'Delete'}
          busy={busy}
          onConfirm={() => void doDelete()}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

const Empty = ({ cols, children }: { cols: number; children: ReactNode }) => (
  <tr><td colSpan={cols} className="p-10 text-center text-base text-ink-soft">{children}</td></tr>
);

interface MasterFormProps {
  kind: MasterKind; label: string; record: Partial<MasterRecord>; all: MasterRecord[];
  onClose: () => void; onSaved: (isNew: boolean) => void;
}

function MasterForm({ kind, label, record, all, onClose, onSaved }: MasterFormProps) {
  const isNew = !record.id;
  const [form, setForm] = useState({
    name: record.name ?? '', mail_alias: record.mail_alias ?? '', parent_id: record.parent_id ? String(record.parent_id) : '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setErrors({ name: 'This field is required' }); return; }
    setBusy(true);
    setMsg('');
    try {
      if (isNew) await api.post(`/${kind}`, form);
      else await api.put(`/${kind}/${record.id}`, form);
      onSaved(isNew);
    } catch (err) {
      const apiErr = err as ApiError;
      setErrors(apiErr.errors ?? {}); setMsg(apiErr.message);
    } finally { setBusy(false); }
  };

  const state = (k: string) => (errors[k] ? 'invalid' : 'default') as 'invalid' | 'default';

  return (
    <Modal title={isNew ? `Create ${label}` : `Edit ${label}`} onClose={onClose} footer={(
      <>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" form="master-form" disabled={busy}><Icon name="check" size={14} /> {busy ? 'Saving…' : 'Save'}</Button>
      </>
    )}>
      <form id="master-form" onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
        {msg && <Alert>{msg}</Alert>}
        <FormRow label={label} htmlFor="m-name" required error={errors.name}>
          <Input id="m-name" state={state('name')} placeholder={label} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </FormRow>
        <FormRow label="Mail Alias" htmlFor="m-mail" error={errors.mail_alias}>
          <Input id="m-mail" type="email" state={state('mail_alias')} placeholder="team@example.com" value={form.mail_alias}
            onChange={(e) => setForm({ ...form, mail_alias: e.target.value })} />
        </FormRow>
        {kind === 'departments' && (
          <FormRow label="Parent Department" htmlFor="m-parent" error={errors.parent_id}>
            <Select id="m-parent" state={state('parent_id')} value={form.parent_id} onChange={(e) => setForm({ ...form, parent_id: e.target.value })}>
              <option value="">---------</option>
              {all.filter((d) => d.id !== record.id).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </FormRow>
        )}
      </form>
    </Modal>
  );
}
