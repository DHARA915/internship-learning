import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { userKey } from '@/services/storage';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useConfigurationList, useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { SettingsFormDialog, SettingsListPanel, type SettingsValues } from '@/components/common/settings-list';
import type { DataTableColumn } from '@/components/common/DataTable';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CONFIG, CONFIG_TABS, toBody, toFormValues, type ConfigOptions } from '../constants/configuration.config';
import type { AnyConfigRow, ConfigType } from '../types/configuration.types';

const isTab = (t: string | null): t is ConfigType => !!t && (CONFIG_TABS as string[]).includes(t);

/** Employee → Configuration: Horilla's 9 tabs, each a list HR can manage (the tab is kept in ?tab=). */
export default function ConfigurationPage() {
  useDocumentTitle('Configuration');
  const [params, setParams] = useSearchParams();
  const tab = isTab(params.get('tab')) ? (params.get('tab') as ConfigType) : 'shifts';

  return (
    <div className="rounded-xl bg-card p-3 shadow-card">
      <Tabs value={tab} onValueChange={(t) => setParams({ tab: t }, { replace: true })}>
        <TabsList look="box" className="mb-3" aria-label="Configuration lists">
          {CONFIG_TABS.map((t) => <TabsTrigger key={t} look="box" value={t}>{CONFIG[t].tab}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      {/* A new tab starts with a clean search, selection and dialogs. */}
      <ConfigTab key={tab} type={tab} />
    </div>
  );
}

function ConfigTab({ type }: { type: ConfigType }) {
  const cfg = CONFIG[type];
  const { can } = usePermission();
  const userId = useCurrentUser().data?.user.id ?? 0;
  const allowed = { create: can(P.configuration.create), edit: can(P.configuration.edit), delete: can(P.configuration.delete) };

  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const list = useConfigurationList(type, { search: search || undefined, order });
  const rows = useMemo(() => (list.data ?? []) as AnyConfigRow[], [list.data]);
  const { create, update, remove } = useConfigurationMutations(type);

  const { data: lookups } = useEmployeeLookups();
  const fieldSets = useMemo(() => {
    const opts: ConfigOptions = {
      shifts: (lookups?.shifts ?? []).map((s) => ({ value: String(s.id), label: s.name })),
      workTypes: (lookups?.workTypes ?? []).map((w) => ({ value: String(w.id), label: w.name })),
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
    (n) => toast.success(n === 1 ? `${cfg.noun} deleted successfully.` : `${n} ${cfg.noun.toLowerCase()}s deleted successfully.`),
    // Rows still in use can't be deleted; the server says where they're used.
    (err: Error) => toast.error(err.message, { duration: 8000 }),
  );

  const primaryColumn: DataTableColumn<AnyConfigRow> = {
    key: 'name', header: cfg.primaryHeader, sortKey: cfg.unsorted ? undefined : 'name', width: 200,
    text: (r) => (cfg.primaryText ? cfg.primaryText(r) : r.name), cell: cfg.primaryCell,
  };

  return (
    <SettingsListPanel<AnyConfigRow>
      title={cfg.title} noun={cfg.noun} description={cfg.description}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      search={searchText} onSearch={setSearchText} order={order} onToggleOrder={() => setOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
      primaryColumn={primaryColumn} columns={cfg.columns} groupBy={cfg.groupBy} details={cfg.details}
      columnsKey={cfg.chooseColumns ? userKey(`${STORAGE_KEYS.configurationColumns}.${type}`, userId) : undefined}
      can={allowed} onCreate={() => setTarget('new')} onEdit={setTarget} onDelete={onDelete} deleting={remove.isPending}
    >
      <SettingsFormDialog
        open={!!target} onClose={() => setTarget(null)} resetKey={editing ? String(editing.id) : 'new'}
        title={`${editing ? 'Update' : 'Create'} ${cfg.formNoun ?? cfg.noun}`} fields={fields} steps={cfg.steps} idPrefix="cfg"
        initialValues={toFormValues(fields, editing)} onSubmit={submit}
        onAddAnother={editing ? undefined : (saved) => {
          const next = toFormValues(fields);
          for (const k of cfg.keepOnAddAnother ?? []) next[k] = saved[k]!;
          return next;
        }}
      />
    </SettingsListPanel>
  );
}
