import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useConfigurationList, useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { ConfigFormDialog, ConfigListPanel, type ConfigValues } from '@/components/common/config-list';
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
    <div>
      <h1 className="mb-4 text-lg font-semibold">Configuration</h1>
      <Tabs value={tab} onValueChange={(t) => setParams({ tab: t }, { replace: true })}>
        <TabsList className="mb-4" aria-label="Configuration lists">
          {CONFIG_TABS.map((t) => <TabsTrigger key={t} value={t}>{CONFIG[t].tab}</TabsTrigger>)}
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
  const allowed = { create: can(P.configuration.create), edit: can(P.configuration.edit), delete: can(P.configuration.delete) };

  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const list = useConfigurationList(type, { search: search || undefined, order });
  const rows = useMemo(() => (list.data ?? []) as AnyConfigRow[], [list.data]);
  const { create, update, remove } = useConfigurationMutations(type);

  const { data: lookups } = useEmployeeLookups();
  const fields = useMemo(() => {
    const opts: ConfigOptions = {
      shifts: (lookups?.shifts ?? []).map((s) => ({ value: String(s.id), label: s.name })),
      workTypes: (lookups?.workTypes ?? []).map((w) => ({ value: String(w.id), label: w.name })),
    };
    return cfg.fields(opts);
  }, [cfg, lookups]);

  const [target, setTarget] = useState<'new' | AnyConfigRow | null>(null);
  const editing = target && target !== 'new' ? target : undefined;

  const submit = async (values: ConfigValues) => {
    const body = toBody(fields, values);
    if (editing) {
      await update.mutateAsync({ id: editing.id, body });
      toast.success(`${cfg.noun} updated successfully.`);
    } else {
      await create.mutateAsync(body);
      toast.success(`${cfg.noun} created successfully.`);
    }
  };

  const onDelete = (ids: number[]) => remove.mutateAsync(ids).then(
    (n) => toast.success(n === 1 ? `${cfg.noun} deleted successfully.` : `${n} ${cfg.title.toLowerCase()} deleted successfully.`),
    // Rows still in use can't be deleted; the server says where they're used.
    (err: Error) => toast.error(err.message, { duration: 8000 }),
  );

  const primaryColumn: DataTableColumn<AnyConfigRow> = {
    key: 'name', header: cfg.primaryHeader, sortKey: 'name', width: 220, text: (r) => (cfg.primaryText ? cfg.primaryText(r) : r.name),
  };

  return (
    <ConfigListPanel<AnyConfigRow>
      title={cfg.title} noun={cfg.noun} description={cfg.description}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      search={searchText} onSearch={setSearchText} order={order} onToggleOrder={() => setOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
      primaryColumn={primaryColumn} columns={cfg.columns} groupBy={cfg.groupBy}
      can={allowed} onCreate={() => setTarget('new')} onEdit={setTarget} onDelete={onDelete} deleting={remove.isPending}
    >
      <ConfigFormDialog
        open={!!target} onClose={() => setTarget(null)} resetKey={editing ? String(editing.id) : 'new'}
        title={`${editing ? 'Update' : 'Create'} ${cfg.noun}`} fields={fields}
        initialValues={toFormValues(fields, editing)} onSubmit={submit}
        onAddAnother={editing ? undefined : (saved) => {
          const next = toFormValues(fields);
          for (const k of cfg.keepOnAddAnother ?? []) next[k] = saved[k]!;
          return next;
        }}
      />
    </ConfigListPanel>
  );
}
