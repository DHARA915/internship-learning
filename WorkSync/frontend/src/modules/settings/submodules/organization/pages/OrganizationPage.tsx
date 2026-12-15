import { useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { toast } from 'sonner';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useOrganizationList, useOrganizationMutations } from '@/hooks/queries/settings/useOrganization';
import { organizationService } from '../services/organization.service';
import type { DataTableColumn } from '@/components/common/DataTable';
import { SettingsListPanel } from '@/components/common/settings-list';
import { ORG_CONFIG } from '../constants/organization.config';
import { CompanyFormDialog } from '../components/CompanyFormDialog';
import { DepartmentFormDialog } from '../components/DepartmentFormDialog';
import { JobPositionFormDialog } from '../components/JobPositionFormDialog';
import { JobRoleFormDialog } from '../components/JobRoleFormDialog';
import type { Company, Department, JobPosition, JobRole, OrgRow, OrgType } from '../types/organization.types';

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
  const { remove } = useOrganizationMutations(type);

  // Dropdowns of the form (managers, departments, job positions "Name (Department)").
  const { data: lookups } = useEmployeeLookups();
  const departmentNames = useMemo(() => new Map((lookups?.departments ?? []).map((data) => [data.id, data.name])), [lookups]);
  const managers = useMemo(() => (lookups?.managers ?? []).map((match) => ({ value: String(match.id), label: match.name })), [lookups]);
  const departments = useMemo(() => (lookups?.departments ?? []).map((data) => ({ value: String(data.id), label: data.name })), [lookups]);
  const jobPositions = useMemo(() => (lookups?.jobPositions ?? []).map((part) =>
    ({ value: String(part.id), label: `${part.name} (${departmentNames.get(part.department_id ?? 0) ?? '—'})` })), [lookups, departmentNames]);

  const [target, setTarget] = useState<'new' | OrgRow | null>(null);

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
      deleteUsage={(type === 'departments' || type === 'job-positions') ? (ids) => organizationService.usage(type, ids) : undefined}
    >
      {type === 'companies' && <CompanyFormDialog target={target as 'new' | Company | null} onClose={() => setTarget(null)} />}
      {type === 'departments' && <DepartmentFormDialog target={target as 'new' | Department | null} onClose={() => setTarget(null)} managers={managers} />}
      {type === 'job-positions' && <JobPositionFormDialog target={target as 'new' | JobPosition | null} onClose={() => setTarget(null)} departments={departments} />}
      {type === 'job-roles' && <JobRoleFormDialog target={target as 'new' | JobRole | null} onClose={() => setTarget(null)} jobPositions={jobPositions} />}
    </SettingsListPanel>
  );
}
