import { useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { toast } from 'sonner';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useOrganizationList, useOrganizationMutations } from '@/hooks/queries/settings/useOrganization';
import type { DataTableColumn } from '@/components/common/DataTable';
import { SettingsFormDialog, SettingsListPanel, type SettingsField, type SettingsValues } from '@/components/common/settings-list';
import { ORG_CONFIG, toBody, toFormValues, type OptionSource } from '../constants/organization.config';
import type { OrgRow, OrgType } from '../types/organization.types';

const TYPES: OrgType[] = ['companies', 'departments', 'job-positions', 'job-roles'];

/** Settings → Organization → Companies / Departments / Job Positions / Job Roles (the URL picks the list). */
export default function OrganizationPage() {
  const segment = useLocation().pathname.split('/').filter(Boolean).at(-1) as OrgType;
  const type = TYPES.includes(segment) ? segment : 'departments';
  // A new list starts with a clean search, selection and dialogs.
  return <OrgList key={type} type={type} />;
}

function OrgList({ type }: { type: OrgType }) {
  const cfg = ORG_CONFIG[type];
  useDocumentTitle(cfg.title);
  const { can } = usePermission();
  const keys = P.orgPage[type];
  const allowed = { create: can(keys.create), edit: can(keys.edit), delete: can(keys.delete) };
  const plural = cfg.title.toLowerCase();

  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const list = useOrganizationList(type, { search: search || undefined, order });
  const rows = useMemo(() => list.data ?? [], [list.data]);
  const { create, update, remove } = useOrganizationMutations(type);

  // Dropdowns of the form (managers, departments, job positions "Name (Department)").
  const { data: lookups } = useEmployeeLookups();
  const fields = useMemo<SettingsField[]>(() => {
    const depts = new Map((lookups?.departments ?? []).map((data) => [data.id, data.name]));
    const options: Record<OptionSource, { value: string; label: string }[]> = {
      managers: (lookups?.managers ?? []).map((match) => ({ value: String(match.id), label: match.name })),
      departments: (lookups?.departments ?? []).map((data) => ({ value: String(data.id), label: data.name })),
      jobPositions: (lookups?.jobPositions ?? []).map((part) => ({ value: String(part.id), label: `${part.name} (${depts.get(part.department_id ?? 0) ?? '—'})` })),
    };
    return cfg.fields.map((field) => ({ ...field, options: field.options ? options[field.options] : undefined }));
  }, [cfg, lookups]);

  const [target, setTarget] = useState<'new' | OrgRow | null>(null);
  const editing = target && target !== 'new' ? target : undefined;

  const submit = async (values: SettingsValues) => {
    const body = toBody(type, values as Record<string, string | boolean>);
    if (editing) {
      await update.mutateAsync({ id: editing.id, body });
      toast.success(`${cfg.noun} updated successfully.`);
    } else {
      await create.mutateAsync(body);
      toast.success(`${cfg.noun} created successfully.`);
    }
  };

  const onDelete = (ids: number[]) => remove.mutateAsync(ids).then(
    (result) => toast.success(result === 1 ? `${cfg.noun} deleted successfully.` : `${result} ${plural} deleted successfully.`),
    // In-use rows can't be deleted; the server says where they're used.
    (err: Error) => toast.error(err.message, { duration: 8000 }),
  );

  const nameColumn: DataTableColumn<OrgRow> = { key: 'name', header: cfg.noun, sortKey: 'name', width: 220, text: (orgRow) => orgRow.name };

  return (
    <SettingsListPanel<OrgRow>
      look="card" title={cfg.title} noun={cfg.noun} plural={plural} description={cfg.description}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      search={searchText} onSearch={setSearchText} order={order} onToggleOrder={() => setOrder((previousOrder) => (previousOrder === 'asc' ? 'desc' : 'asc'))}
      primaryColumn={nameColumn} columns={cfg.columns} groupBy={cfg.groupBy} groupStyle="list"
      can={allowed} onCreate={() => setTarget('new')} onEdit={setTarget} onDelete={onDelete} deleting={remove.isPending}
    >
      <SettingsFormDialog
        open={!!target} onClose={() => setTarget(null)} resetKey={editing ? String(editing.id) : 'new'} idPrefix="org"
        title={`${editing ? 'Update' : 'Create'} ${cfg.noun}`} fields={fields}
        initialValues={toFormValues(type, editing)} onSubmit={submit}
        // Keeps the parent, so several positions can be added to one department in a row.
        onAddAnother={editing ? undefined : (saved) => ({ ...toFormValues(type), ...(cfg.keepOnAddAnother ? { [cfg.keepOnAddAnother]: saved[cfg.keepOnAddAnother]! } : {}) })}
      />
    </SettingsListPanel>
  );
}
