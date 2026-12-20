import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { PREFERENCE_KEYS } from '@/constants/storageKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useConfigurationList, useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { ListPage } from '@/components/common/ListPage';
import { useRecordList } from '@/components/common/record-list';
import type { DataTableColumn } from '@/components/common/DataTable';
import { TabbedCard } from '@/components/common/TabbedCard';
import { CONFIG, CONFIG_TABS } from '../constants/configuration.config';
import type {
  AdditionalInfoField, AnyConfigRow, ConfigType, DisciplinaryActionType, EmployeeTag, NamedItem, Rotation, Shift, ShiftSchedule,
} from '../types/configuration.types';
import { ShiftFormDialog } from '../components/ShiftFormDialog';
import { ShiftScheduleFormDialog } from '../components/ShiftScheduleFormDialog';
import { RotationFormDialog } from '../components/RotationFormDialog';
import { WorkTypeFormDialog } from '../components/WorkTypeFormDialog';
import { EmployeeTypeFormDialog } from '../components/EmployeeTypeFormDialog';
import { EmployeeTagFormDialog } from '../components/EmployeeTagFormDialog';
import { AdditionalInfoFieldFormDialog } from '../components/AdditionalInfoFieldFormDialog';
import { DisciplinaryActionTypeFormDialog } from '../components/DisciplinaryActionTypeFormDialog';
import { useListValue } from '@/hooks/store/useListValue';

/** Employee → Configuration: Horilla's 9 tabs, each a list HR can manage (the tab is kept in ?tab=). Each tab has its own permission. */
export default function ConfigurationPage() {
  useDocumentTitle('Configuration');
  const { can } = usePermission();
  const tabs = useMemo(() => CONFIG_TABS.filter((tab) => can(P.configTab[tab].view)).map((tab) => ({ value: tab, label: CONFIG[tab].tab })), [can]);
  return <TabbedCard tabs={tabs} label="Configuration lists">{(tab) => <ConfigTab type={tab} />}</TabbedCard>;
}

function ConfigTab({ type }: { type: ConfigType }) {
  const cfg = CONFIG[type];
  const { can } = usePermission();
  const keys = P.configTab[type];
  const allowed = { create: can(keys.create), edit: can(keys.edit), delete: can(keys.delete) };

  const listKey = `employee.configuration.${type}`;
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useListValue<'asc' | 'desc'>(listKey, 'order', 'asc');
  const list = useConfigurationList(type, { search: search || undefined, order });
  const rows = useMemo(() => (list.data ?? []) as AnyConfigRow[], [list.data]);
  const { remove } = useConfigurationMutations(type);

  const { data: lookups } = useEmployeeLookups();
  const shiftOptions = useMemo(() => (lookups?.shifts ?? []).map((value) => ({ value: String(value.id), label: value.name })), [lookups]);
  const workTypeOptions = useMemo(() => (lookups?.workTypes ?? []).map((item) => ({ value: String(item.id), label: item.name })), [lookups]);

  const [target, setTarget] = useState<'new' | AnyConfigRow | null>(null);
  const onClose = () => setTarget(null);

  const onDelete = (ids: number[]) => remove.mutateAsync(ids).then(
    (result) => toast.success(result === 1 ? `${cfg.noun} deleted successfully.` : `${result} ${cfg.noun.toLowerCase()}s deleted successfully.`),
    // Rows still in use can't be deleted; the server says where they're used.
    (err: Error) => toast.error(err.message, { duration: 8000 }),
  );

  const records = useRecordList<AnyConfigRow>({
    listKey: listKey,
    rows, loading: list.isPending, error: list.isError ? (list.error as Error) : null, search, order, noun: cfg.noun, heading: cfg.title, description: cfg.description,
    can: allowed, onEdit: setTarget, onDelete, deleting: remove.isPending, details: cfg.details, grouped: !!cfg.groupBy, chooseColumns: !!cfg.chooseColumns,
  });

  const primaryColumn: DataTableColumn<AnyConfigRow> = {
    key: 'name', header: cfg.primaryHeader, sortKey: cfg.unsorted ? undefined : 'name', width: 200,
    text: (row) => (cfg.primaryText ? cfg.primaryText(row) : row.name), cell: cfg.primaryCell,
  };

  const dialog = () => {
    switch (type) {
      case 'shifts':
        return <ShiftFormDialog target={target as 'new' | Shift | null} onClose={onClose} />;
      case 'shift-schedules':
        return <ShiftScheduleFormDialog shiftOptions={shiftOptions} target={target as 'new' | ShiftSchedule | null} onClose={onClose} />;
      case 'rotating-shifts':
        return <RotationFormDialog type={type} item="Shift" options={shiftOptions} target={target as 'new' | Rotation | null} onClose={onClose} />;
      case 'work-types':
        return <WorkTypeFormDialog target={target as 'new' | NamedItem | null} onClose={onClose} />;
      case 'rotating-work-types':
        return <RotationFormDialog type={type} item="Work Type" options={workTypeOptions} target={target as 'new' | Rotation | null} onClose={onClose} />;
      case 'employee-types':
        return <EmployeeTypeFormDialog target={target as 'new' | NamedItem | null} onClose={onClose} />;
      case 'employee-tags':
        return <EmployeeTagFormDialog target={target as 'new' | EmployeeTag | null} onClose={onClose} />;
      case 'additional-info-fields':
        return <AdditionalInfoFieldFormDialog target={target as 'new' | AdditionalInfoField | null} onClose={onClose} />;
      case 'disciplinary-action-types':
        return <DisciplinaryActionTypeFormDialog target={target as 'new' | DisciplinaryActionType | null} onClose={onClose} />;
    }
  };

  return (
    <ListPage<AnyConfigRow>
      embedded title={cfg.title} {...records.listProps}
      searchText={searchText} onSearch={setSearchText} createLabel="Create" onCreate={allowed.create ? () => setTarget('new') : undefined}
      loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={primaryColumn} columns={cfg.columns ?? []} groupBy={cfg.groupBy} maxHeight="calc(100dvh - 330px)"
      columnsKey={cfg.chooseColumns ? `${PREFERENCE_KEYS.configurationColumns}.${type}` : undefined}
      sort={{ key: primaryColumn.sortKey ?? 'name', order }} onSort={() => setOrder((previousOrder) => (previousOrder === 'asc' ? 'desc' : 'asc'))}
    >
      {records.dialogs}
      {dialog()}
    </ListPage>
  );
}
