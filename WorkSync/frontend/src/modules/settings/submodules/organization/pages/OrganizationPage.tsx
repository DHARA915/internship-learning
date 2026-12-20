import { useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useOrganizationList, useOrganizationMutations } from '@/hooks/queries/settings/useOrganization';
import { organizationService } from '../services/organization.service';
import type { DataTableColumn } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/EmptyState';
import { GroupedList } from '@/components/common/GroupedList';
import { ListPage } from '@/components/common/ListPage';
import { PageLoader } from '@/components/common/PageLoader';
import { useRecordList } from '@/components/common/record-list';
import { ORG_CONFIG } from '../constants/organization.config';
import { CompanyFormDialog } from '../components/CompanyFormDialog';
import { DepartmentFormDialog } from '../components/DepartmentFormDialog';
import { JobPositionFormDialog } from '../components/JobPositionFormDialog';
import { JobRoleFormDialog } from '../components/JobRoleFormDialog';
import type { Company, Department, JobPosition, JobRole, OrgRow, OrgType } from '../types/organization.types';
import { useListValue } from '@/hooks/store/useListValue';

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
  const { can } = usePermission();
  const keys = P.orgPage[type];
  const allowed = { create: can(keys.create), edit: can(keys.edit), delete: can(keys.delete) };
  const plural = cfg.title.toLowerCase();

  const listKey = `settings.organization.${type}`;
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useListValue<'asc' | 'desc'>(listKey, 'order', 'asc');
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

  const records = useRecordList<OrgRow>({
    listKey: listKey,
    rows, loading: list.isPending, error: list.isError ? (list.error as Error) : null, search, order, noun: cfg.noun, plural, description: cfg.description,
    can: allowed, onEdit: setTarget, onDelete, deleting: remove.isPending, grouped: !!cfg.groupBy,
    deleteUsage: (type === 'departments' || type === 'job-positions') ? (ids) => organizationService.usage(type, ids) : undefined,
  });

  const nameColumn: DataTableColumn<OrgRow> = { key: 'name', header: cfg.noun, sortKey: 'name', width: 220, text: (orgRow) => orgRow.name };

  // Job positions and job roles show as a one-column list grouped under their parent; companies and departments are tables.
  const groupedView = cfg.groupBy ? (
    list.isPending ? <PageLoader inline /> : rows.length
      ? <GroupedList items={rows} groupBy={cfg.groupBy} itemLabel={(orgRow) => orgRow.name} header={cfg.noun} actions={records.listProps.rowActions} expandAll={!!search} />
      : <EmptyState title={records.listProps.emptyTitle} />
  ) : undefined;

  return (
    <ListPage<OrgRow>
      title={cfg.title} {...records.listProps}
      searchText={searchText} onSearch={setSearchText} createLabel="Create" onCreate={allowed.create ? () => setTarget('new') : undefined}
      loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={nameColumn} columns={cfg.columns ?? []} cards={groupedView}
      sort={{ key: 'name', order }} onSort={() => setOrder((previousOrder) => (previousOrder === 'asc' ? 'desc' : 'asc'))}
    >
      {records.dialogs}
      {type === 'companies' && <CompanyFormDialog target={target as 'new' | Company | null} onClose={() => setTarget(null)} />}
      {type === 'departments' && <DepartmentFormDialog target={target as 'new' | Department | null} onClose={() => setTarget(null)} managers={managers} />}
      {type === 'job-positions' && <JobPositionFormDialog target={target as 'new' | JobPosition | null} onClose={() => setTarget(null)} departments={departments} />}
      {type === 'job-roles' && <JobRoleFormDialog target={target as 'new' | JobRole | null} onClose={() => setTarget(null)} jobPositions={jobPositions} />}
    </ListPage>
  );
}
