import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Check, ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Info, LoaderCircle, Lock, SearchX, Trash2 } from 'lucide-react';
import type { FieldAccess, FieldGroup, Scope } from '@/modules/auth';
import { usePermission } from '@/hooks/auth/usePermission';
import { useRoleMutations } from '@/hooks/queries/settings/useRoles';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import { EmptyState } from '@/components/common/EmptyState';
import { ActionDialog } from '@/components/common/ActionDialog';
import { cn } from '@/lib/cn';
import {
  FIELD_ACCESS_LABEL, FIELD_ACCESS_ORDER, FIELD_GROUP_LABEL, NO_PERMISSION_FILTER, SCOPE_LABEL, SCOPE_ORDER, SCOPE_SHORT, scopeRank,
} from '../constants/role.labels';
import { roleEditorSchema, type RoleEditorValues } from '../schemas/role.schema';
import type { FeatureDef, PermissionFilter, Role, RoleCatalog } from '../types/role.types';

const valuesOf = (role: Role): RoleEditorValues => ({ name: role.name, description: role.description ?? '', grants: role.grants, fields: role.fields });

interface Inherited { grants: Record<string, Scope>; fields: Record<FieldGroup, FieldAccess> }

/** What a role gets from its parent chain when it sets nothing itself: the nearest role that sets a value decides (the server resolves it the same way). */
function inheritedOf(role: Role, roles: Role[]): Inherited {
  const out: Inherited = { grants: {}, fields: { personal: 'hidden', sensitive: 'hidden' } };
  const seen = new Set<number>();
  for (let roleItem = roles.find((currentRole) => currentRole.id === role.parent_role_id); roleItem && !seen.has(roleItem.id); roleItem = roles.find((currentRole) => currentRole.id === roleItem!.parent_role_id)) {
    seen.add(roleItem.id);
    for (const [key, value] of Object.entries(roleItem.grants)) out.grants[key] ??= value;
    for (const fieldGroup of Object.keys(out.fields) as FieldGroup[]) {
      if (out.fields[fieldGroup] === 'hidden') out.fields[fieldGroup] = roleItem.fields[fieldGroup];
    }
  }
  return out;
}

interface Props { role: Role; roles: Role[]; catalog: RoleCatalog; initialFilter?: PermissionFilter; onFilterChange?: (filter: PermissionFilter) => void; onDeleted: () => void }

/** Permission grid (feature × action → scope) and field access for one role. Read-only when `edit_block` is set. */
export function RoleEditor({ role, roles, catalog, initialFilter = NO_PERMISSION_FILTER, onFilterChange, onDeleted }: Props) {
  const [filter, setFilter] = useState<PermissionFilter>(initialFilter);
  const { scopeOf, isSuperAdmin, fields: myFields } = usePermission();
  const { update, remove } = useRoleMutations();
  const { control, handleSubmit, reset, setError, setValue, formState: { isDirty: dirty } } = useForm<RoleEditorValues>({ resolver: zodResolver(roleEditorSchema), defaultValues: valuesOf(role) });
  const [grants, fields] = useWatch({ control, name: ['grants', 'fields'] });
  const [confirmDelete, setConfirmDelete] = useState(false);
  // After a save the role comes back from the server: it becomes the new starting point, and anything still being edited stays.
  useEffect(() => { reset(valuesOf(role), { keepDirtyValues: true }); }, [role, reset]);
  const readOnly = !!role.edit_block;
  // The Role dropdown above already names the role, so the name is a field only where it can be changed: a role the company made itself.
  const canRename = !readOnly && !role.is_system;
  const inherited = useMemo(() => inheritedOf(role, roles), [role, roles]);
  const parent = roles.find((currentRole) => currentRole.id === role.parent_role_id);

  // Column and group labels come from the server's permission registry, so a new module or action needs no change here.
  const actionLabel = useMemo(() => Object.fromEntries(catalog.actions.map((action) => [action.key, action.label])), [catalog]);
  const moduleLabel = useMemo(() => Object.fromEntries(catalog.modules.map((moduleEntry) => [moduleEntry.key, moduleEntry.label])), [catalog]);
  const actions = useMemo(() => catalog.actions.map((action) => action.key).filter((value) => catalog.features.some((feature) => feature.actions.includes(value))), [catalog]);
  // Module → submodule (as in the sidebar) → one row per feature / tab.
  const modules = useMemo(() => {
    const out = new Map<string, Map<string, FeatureDef[]>>();
    for (const featureDef of catalog.features) {
      const subs = out.get(featureDef.module) ?? out.set(featureDef.module, new Map()).get(featureDef.module)!;
      (subs.get(featureDef.submodule) ?? subs.set(featureDef.submodule, []).get(featureDef.submodule)!).push(featureDef);
    }
    return [...out].map(([module, subs]) => ({ module, subs: [...subs].map(([name, features]) => ({ name, features })) }));
  }, [catalog]);
  // Nobody can hand out a scope wider than their own (the server checks this too).
  const maxScope = (key: string) => (isSuperAdmin ? 'all' : scopeOf(key));
  const setGrant = (key: string, value: string) => {
    const next = { ...grants };
    if (value) next[key] = value as Scope; else delete next[key];
    setValue('grants', next, { shouldDirty: true });
  };

  // Modules / submodules expanded in the grid (modules start open, submodules closed).
  const allGroups = useMemo(() => modules.flatMap((module) => [module.module, ...module.subs.map((sub) => `${module.module}/${sub.name}`)]), [modules]);
  const [open, setOpen] = useState<Set<string>>(() => {
    if (filter.query.trim() || filter.grantedOnly) return new Set(allGroups);
    if (filter.module !== 'all') return new Set(allGroups.filter((group) => group === filter.module || group.startsWith(`${filter.module}/`)));
    return new Set(modules.map((module) => module.module));
  });
  const toggle = (id: string) => setOpen((previousOpen) => { const updated = new Set(previousOpen); if (updated.has(id)) updated.delete(id); else updated.add(id); return updated; });
  /** Actions granted (here or inherited) out of all actions of these features. */
  const countOf = (features: FeatureDef[]) => {
    const keys = features.flatMap((feature) => feature.actions.map((action) => `${feature.module}.${feature.feature}.${action}`));
    return { granted: keys.filter((currentKeys) => grants[currentKeys] || inherited.grants[currentKeys]).length, total: keys.length };
  };

  // Finding a permission: a search box (module, submodule or feature name), one chip per module, and "granted only" to see what this role can do.
  // Filtering only hides rows: every value stays in the form, so nothing is lost or changed by searching.
  const { query, module: moduleFilter, grantedOnly } = filter;
  const needle = query.trim().toLowerCase();
  const defaultOpen = () => new Set(modules.map((module) => module.module));
  const isGranted = (feature: FeatureDef) => feature.actions.some((action) => { const key = `${feature.module}.${feature.feature}.${action}`; return grants[key] || inherited.grants[key]; });
  const visible = modules.filter((module) => moduleFilter === 'all' || module.module === moduleFilter).map(({ module: mod, subs }) => {
    const moduleMatches = !!needle && (moduleLabel[mod] ?? mod).toLowerCase().includes(needle);
    return {
      module: mod,
      // The counts beside a heading are always out of the whole module / submodule, not just what the search leaves showing.
      allFeatures: subs.flatMap((sub) => sub.features),
      // Each module's table has only the columns its own features use (Settings: View, Create, Edit, Delete), so it fits the page without scrolling sideways.
      columns: actions.filter((action) => subs.some((sub) => sub.features.some((feature) => feature.actions.includes(action)))),
      subs: subs.map(({ name, features }) => {
        const subMatches = !!needle && name.toLowerCase().includes(needle);
        return {
          name,
          allFeatures: features,
          features: features.filter((feature) => (!needle || moduleMatches || subMatches || feature.label.toLowerCase().includes(needle)) && (!grantedOnly || isGranted(feature))),
        };
      }).filter((sub) => sub.features.length > 0),
    };
  }).filter((module) => module.subs.length > 0);
  // While searching or narrowing, everything that matches is shown open; clearing goes back to the usual view.
  const narrow = (nextQuery: string, nextGrantedOnly: boolean, nextModule: string) => {
    const nextFilter = { query: nextQuery, grantedOnly: nextGrantedOnly, module: nextModule };
    setFilter(nextFilter); onFilterChange?.(nextFilter);
    if (nextQuery.trim() || nextGrantedOnly) setOpen(new Set(allGroups));
    else if (nextModule !== 'all') setOpen(new Set(allGroups.filter((group) => group === nextModule || group.startsWith(`${nextModule}/`))));
    else setOpen(defaultOpen());
  };

  const featureRow = (featureDef: FeatureDef, indent: boolean, columns: string[]) => (
    <tr key={featureDef.feature} className="border-t border-border">
      <th scope="row" className={cn('bg-card py-1.5 pr-3 text-left font-medium break-words md:max-lg:sticky md:max-lg:left-0 md:max-lg:z-[1]', indent ? 'pl-10' : 'pl-7')}>{featureDef.label}</th>
      {columns.map((action) => {
        if (!featureDef.actions.includes(action)) return <td key={action} className="px-2 py-1.5" />;
        const key = `${featureDef.module}.${featureDef.feature}.${action}`;
        const from = inherited.grants[key];
        const mine = maxScope(key);
        return (
          <td key={action} className="px-1 py-1.5">
            {/* The real <select> sits invisibly over a short label, so the cell fits a narrow column and still opens the full list of scopes. */}
            <span className="relative block">
              <Select size="sm" aria-label={`${featureDef.label}: ${actionLabel[action] ?? action}`} value={grants[key] ?? ''} disabled={readOnly}
                title={grants[key] ? SCOPE_LABEL[grants[key]] : from ? `${SCOPE_LABEL[from]}, from ${parent?.name ?? 'the parent role'}` : 'Not granted'}
                onChange={(event) => setGrant(key, event.target.value)}
                className="peer absolute inset-0 z-[1] h-full cursor-pointer border-0 p-0 opacity-0 disabled:cursor-default disabled:opacity-0">
                {/* "No access" is the way back from any grant. When a parent role gives this permission the empty choice keeps the parent's scope; any other scope replaces it for this role,
                    narrower or wider. Only a scope beyond the viewer's own is off, so a Super Admin can always pick any. */}
                <option value="">{from ? `↑ ${SCOPE_LABEL[from]} (inherited)` : '— No access'}</option>
                {SCOPE_ORDER.map((scope) => (
                  <option key={scope} value={scope} disabled={scopeRank(scope) > scopeRank(mine)}>{SCOPE_LABEL[scope]}</option>
                ))}
              </Select>
              <Badge aria-hidden tone={grants[key] ? 'accent' : 'neutral'} outlined={!grants[key]} size="xs"
                className={cn('flex h-7 w-full justify-between gap-0.5 rounded-md px-1 peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40', readOnly && 'opacity-60')}>
                <span className="truncate">{grants[key] ? SCOPE_SHORT[grants[key]] : from ? `↑ ${SCOPE_SHORT[from]}` : '—'}</span>
                {!readOnly && <ChevronDown className="size-3 shrink-0 opacity-60" />}
              </Badge>
            </span>
          </td>
        );
      })}
    </tr>
  );

  const save = handleSubmit((values) => update.mutate(
    { id: role.id, input: { name: values.name.trim(), description: values.description.trim() || null, grants: Object.entries(values.grants).map(([key, scope]) => ({ key, scope })), fields: values.fields } },
    {
      onSuccess: () => { toast.success('Role saved. Changes apply right away.'); reset(values); },
      onError: (error) => { if (!setServerErrors(error, setError)) toast.error(error.message); },
    },
  ));

  if (role.grants_all) {
    return (
      <div className="space-y-3">
        <RoleHeading role={role} parentName={parent?.name} />
        <p className="flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-[13px]"><Lock className="size-3.5 text-primary" />Super Admin always has every permission on every record. It can't be changed.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <RoleHeading role={role} parentName={parent?.name} />
      {readOnly && <p className="flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs"><Info className="size-3.5 shrink-0 text-primary" />{role.edit_block}</p>}

      <div className={cn('grid gap-4', canRename && 'md:grid-cols-2')}>
        {canRename && <ControlledField control={control} name="name" label="Role name" required maxLength={100} />}
        <ControlledField control={control} name="description" label="Description" maxLength={255} disabled={readOnly} />
      </div>

      <section aria-labelledby="perm-heading" className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="perm-heading" className="text-[14px] font-semibold">Permissions</h3>
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setOpen(new Set(allGroups))}><ChevronsUpDown className="size-3.5" /> Expand all</Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(new Set())}><ChevronsDownUp className="size-3.5" /> Collapse all</Button>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          <FormField type="search" name="permission-search" value={query} placeholder="Search module, submodule or permission…" inputClassName="sm:w-80"
            onChange={(text) => narrow(text, grantedOnly, moduleFilter)} />
          <FormField type="switch" name="granted-only" label="Granted only" value={grantedOnly} onChange={(checked) => narrow(query, checked, moduleFilter)} />
        </div>
        <Tabs value={moduleFilter} onValueChange={(value) => narrow(query, grantedOnly, value)}>
          <TabsList look="sub" aria-label="Show the permissions of one module">
            <TabsTrigger look="sub" value="all">All modules</TabsTrigger>
            {modules.map(({ module: mod, subs }) => {
              const count = countOf(subs.flatMap((sub) => sub.features));
              return (
                <TabsTrigger key={mod} look="sub" value={mod}>
                  {moduleLabel[mod] ?? mod}
                  <Badge tone={count.granted ? 'accent' : 'neutral'} size="xs">{count.granted}/{count.total}</Badge>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
        <p className="text-xs text-muted-foreground">
          Pick how far each action reaches. <b>Own</b> = their own record · <b>Direct</b> = direct reports · <b>Team</b> = all reports · <b>Dept</b> = their department · <b>Company</b> · <b>All</b> = everyone.
          {parent && <> A value marked ↑ comes from <b>{parent.name}</b>; pick another to replace it for this role only.</>} Click a module or submodule name to expand or collapse it.
        </p>
        {/* One table per module, with the columns that module uses and a header that stays in view while its rows scroll. Only a narrow screen scrolls sideways. */}
        <div className="space-y-4">
          {visible.map(({ module: mod, allFeatures, columns, subs }) => {
            const modOpen = open.has(mod);
            return (
              <div key={mod} className="rounded-lg border border-border max-lg:overflow-x-auto">
                <table className="w-full table-fixed border-collapse text-xs max-lg:min-w-[760px]">
                  <colgroup>
                    <col className="w-[24%]" />
                    {columns.map((action) => <col key={action} />)}
                  </colgroup>
                  <thead className="sticky top-[75px] z-[5] bg-muted max-md:static text-left shadow-[0_1px_0_0_var(--color-border)]">
                    <tr>
                      <th scope="col" className="rounded-tl-lg px-3 py-2 md:max-lg:sticky md:max-lg:left-0 md:max-lg:z-[1] md:max-lg:bg-muted">
                        <Button variant="bare" type="button" onClick={() => toggle(mod)} aria-expanded={modOpen}
                          className="flex items-center gap-2 text-[12.5px] font-semibold tracking-wide uppercase hover:text-primary">
                          <ChevronRight className={cn('size-3.5 shrink-0 transition-transform', modOpen && 'rotate-90')} />
                          {moduleLabel[mod] ?? mod}
                          <Badge tone={countOf(allFeatures).granted ? 'accent' : 'neutral'} size="xs" className="normal-case tracking-normal">
                            {countOf(allFeatures).granted}/{countOf(allFeatures).total}
                          </Badge>
                        </Button>
                      </th>
                      {modOpen
                        ? columns.map((action) => <th key={action} scope="col" className="px-1.5 py-2 text-[11px] leading-tight font-semibold">{actionLabel[action] ?? action}</th>)
                        : <th scope="col" colSpan={columns.length} />}
                    </tr>
                  </thead>
                  {modOpen && (
                    <tbody>
                      {subs.flatMap(({ name, features, allFeatures: subFeatures }) => {
                        // A submodule that is a single page (Organization Chart) is one row, without its own heading.
                        if (features.length === 1 && features[0]!.label === name) return [featureRow(features[0]!, false, columns)];
                        const id = `${mod}/${name}`;
                        return [
                          <GroupRow key={`sub-${id}`} label={name} open={open.has(id)} onToggle={() => toggle(id)} span={columns.length + 1} count={countOf(subFeatures)} />,
                          ...(open.has(id) ? features.map((feature) => featureRow(feature, true, columns)) : []),
                        ];
                      })}
                    </tbody>
                  )}
                </table>
              </div>
            );
          })}
        </div>
        {visible.length === 0 && (
          <EmptyState icon={SearchX} title={needle ? `No permission matches "${query.trim()}"` : 'This role has no permissions granted yet'}>
            {(needle || grantedOnly) && <Button variant="link" onClick={() => narrow('', false, 'all')}>Clear search and filters</Button>}
          </EmptyState>
        )}
      </section>

      <section aria-labelledby="fields-heading" className="space-y-2">
        <h3 id="fields-heading" className="text-[14px] font-semibold">Employee fields</h3>
        <p className="text-xs text-muted-foreground">Applies to other people's records. Everyone can always view their own details.</p>
        <div className="grid gap-4 md:grid-cols-2">
          {catalog.field_groups.map((field_group) => (
            <label key={field_group} className="block space-y-1">
              <span className="text-xs font-semibold">{FIELD_GROUP_LABEL[field_group].label}</span>
              <Select value={fields[field_group]} disabled={readOnly} onChange={(event) => setValue('fields', { ...fields, [field_group]: event.target.value as FieldAccess }, { shouldDirty: true })}>
                {FIELD_ACCESS_ORDER.map((fieldAccess) => (
                  <option key={fieldAccess} value={fieldAccess} disabled={!isSuperAdmin && FIELD_ACCESS_ORDER.indexOf(fieldAccess) > FIELD_ACCESS_ORDER.indexOf(myFields[field_group])}>
                    {FIELD_ACCESS_LABEL[fieldAccess]}{fieldAccess === 'hidden' && inherited.fields[field_group] !== 'hidden' ? ` (inherits ${FIELD_ACCESS_LABEL[inherited.fields[field_group]]})` : ''}
                  </option>
                ))}
              </Select>
              <span className="block text-[11px] text-muted-foreground">{FIELD_GROUP_LABEL[field_group].help}</span>
            </label>
          ))}
        </div>
      </section>

      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          {!role.is_system ? (
            <Button variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)} disabled={role.user_count > 0}
              title={role.user_count > 0 ? 'Remove this role from every login first' : undefined}><Trash2 className="size-3.5" /> Delete role</Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="secondary" disabled={!dirty || update.isPending}
              onClick={() => reset(valuesOf(role))}>Discard</Button>
            <Button onClick={() => void save()} disabled={!dirty || update.isPending}>
              {update.isPending ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Save
            </Button>
          </div>
        </div>
      )}

      <ActionDialog open={confirmDelete} onOpenChange={setConfirmDelete} busy={remove.isPending} confirmLabel="Delete"
        message={`Delete the role "${role.name}"? This cannot be undone.`}
        onConfirm={() => remove.mutate(role.id, {
          onSuccess: () => { toast.success('Role deleted.'); setConfirmDelete(false); onDeleted(); },
          onError: (err) => { toast.error(err.message); setConfirmDelete(false); },
        })} />
    </div>
  );
}

interface GroupRowProps { label: string; open: boolean; onToggle: () => void; span: number; count: { granted: number; total: number } }

/** Clickable submodule heading inside a module's table, with how many of its actions are granted. */
function GroupRow({ label, open, onToggle, span, count }: GroupRowProps) {
  return (
    <tr className="border-t border-border bg-muted/40">
      <th colSpan={span} scope="colgroup" className="p-0 text-left">
        <Button variant="bare" type="button" onClick={onToggle} aria-expanded={open}
          className="flex items-center gap-2 py-2 pr-3 pl-6 text-[12px] font-semibold hover:text-primary max-lg:sticky max-lg:left-0">
          <ChevronRight className={cn('size-3.5 shrink-0 transition-transform', open && 'rotate-90')} />
          {label}
          <Badge tone={count.granted ? 'accent' : 'neutral'} size="xs">
            {count.granted}/{count.total}
          </Badge>
        </Button>
      </th>
    </tr>
  );
}

function RoleHeading({ role, parentName }: { role: Role; parentName?: string }) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[16px] font-semibold">{role.name}</h2>
        {role.is_system && <Badge>System</Badge>}
        {role.auto_rule && <Badge tone="success">Automatic</Badge>}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {role.description}{parentName && <> · Has everything <b>{parentName}</b> has, unless it is changed here</>}
        {role.auto_rule === 'all_users' && ' · Given to every login.'}
        {role.auto_rule === 'has_direct_reports' && ' · Given to anyone who is someone’s reporting manager.'}
      </p>
    </div>
  );
}
