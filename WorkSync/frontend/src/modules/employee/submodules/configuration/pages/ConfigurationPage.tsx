import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { PREFERENCE_KEYS } from '@/constants/storageKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useConfigurationList, useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { SettingsFormDialog, SettingsListPanel, type SettingsValues } from '@/components/common/settings-list';
import type { DataTableColumn } from '@/components/common/DataTable';
import { TabbedCard } from '@/components/common/TabbedCard';
import { CONFIG, CONFIG_TABS, toBody, toFormValues, type ConfigOptions } from '../constants/configuration.config';
import type { AnyConfigRow, ConfigType } from '../types/configuration.types';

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

  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const list = useConfigurationList(type, { search: search || undefined, order });
  const rows = useMemo(() => (list.data ?? []) as AnyConfigRow[], [list.data]);
  const { create, update, remove } = useConfigurationMutations(type);

  const { data: lookups } = useEmployeeLookups();
  const fieldSets = useMemo(() => {
    const opts: ConfigOptions = {
      shifts: (lookups?.shifts ?? []).map((value) => ({ value: String(value.id), label: value.name })),
      workTypes: (lookups?.workTypes ?? []).map((item) => ({ value: String(item.id), label: item.name })),
    };
    return { create: cfg.fields(opts, false), edit: cfg.fields(opts, true) };
  }, [cfg, lookups]);

  const [target, setTarget] = useState<'new' | AnyConfigRow | null>(null);
  const editing = target && target !== 'new' ? target : undefined;
  // Some forms differ when editing (a schedule is created for several days, but edited one day at a time).
  const fields = editing ? fieldSets.edit : fieldSets.create;

  const submit = async (values: SettingsValues) => {
    const body = toBody(fields, values);
    if (editing) {
      await update.mutateAsync({ id: editing.id, body });
      toast.success(`${cfg.noun} updated successfully.`);
    } else {
      const made = await create.mutateAsync(body) as { created?: number };
      toast.success(made?.created && made.created > 1 ? `${made.created} ${cfg.noun.toLowerCase()}s created successfully.` : `${cfg.noun} created successfully.`);
    }
  };

  const onDelete = (ids: number[]) => remove.mutateAsync(ids).then(
    (result) => toast.success(result === 1 ? `${cfg.noun} deleted successfully.` : `${result} ${cfg.noun.toLowerCase()}s deleted successfully.`),
    // Rows still in use can't be deleted; the server says where they're used.
    (err: Error) => toast.error(err.message, { duration: 8000 }),
  );

  const primaryColumn: DataTableColumn<AnyConfigRow> = {
    key: 'name', header: cfg.primaryHeader, sortKey: cfg.unsorted ? undefined : 'name', width: 200,
    text: (row) => (cfg.primaryText ? cfg.primaryText(row) : row.name), cell: cfg.primaryCell,
  };

  return (
    <SettingsListPanel<AnyConfigRow>
      title={cfg.title} noun={cfg.noun} description={cfg.description}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      search={searchText} onSearch={setSearchText} order={order} onToggleOrder={() => setOrder((previousOrder) => (previousOrder === 'asc' ? 'desc' : 'asc'))}
      primaryColumn={primaryColumn} columns={cfg.columns} groupBy={cfg.groupBy} details={cfg.details}
      columnsKey={cfg.chooseColumns ? `${PREFERENCE_KEYS.configurationColumns}.${type}` : undefined}
      can={allowed} onCreate={() => setTarget('new')} onEdit={setTarget} onDelete={onDelete} deleting={remove.isPending}
    >
      <SettingsFormDialog
        open={!!target} onClose={() => setTarget(null)} resetKey={editing ? String(editing.id) : 'new'}
        title={`${editing ? 'Update' : 'Create'} ${cfg.formNoun ?? cfg.noun}`} fields={fields} steps={cfg.steps} idPrefix="cfg"
        initialValues={toFormValues(fields, editing)} onSubmit={submit}
        onAddAnother={editing ? undefined : (saved) => {
          const next = toFormValues(fields);
          for (const key of cfg.keepOnAddAnother ?? []) next[key] = saved[key]!;
          return next;
        }}
      />
    </SettingsListPanel>
  );
}
