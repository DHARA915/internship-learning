import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Check, Info, LoaderCircle, Lock, Trash2 } from 'lucide-react';
import type { FieldAccess, FieldGroup, Scope } from '@/modules/auth';
import { usePermission } from '@/hooks/auth/usePermission';
import { useRoleMutations } from '@/hooks/queries/settings/useRoles';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/common/form-field';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { ApiError } from '@/services/http/apiError';
import { cn } from '@/lib/cn';
import {
  ACTION_LABEL, FIELD_ACCESS_LABEL, FIELD_ACCESS_ORDER, FIELD_GROUP_LABEL, MODULE_LABEL, SCOPE_LABEL, SCOPE_ORDER, scopeRank,
} from '../constants/role.labels';
import type { FeatureDef, Role, RoleCatalog } from '../types/role.types';

interface Inherited { grants: Record<string, Scope>; fields: Record<FieldGroup, FieldAccess> }

/** What a role gets from its parent chain (wider scope / higher field access wins). */
function inheritedOf(role: Role, roles: Role[]): Inherited {
  const out: Inherited = { grants: {}, fields: { personal: 'hidden', sensitive: 'hidden' } };
  const seen = new Set<number>();
  for (let p = roles.find((r) => r.id === role.parent_role_id); p && !seen.has(p.id); p = roles.find((r) => r.id === p!.parent_role_id)) {
    seen.add(p.id);
    for (const [k, s] of Object.entries(p.grants)) if (scopeRank(s) > scopeRank(out.grants[k])) out.grants[k] = s;
    for (const g of Object.keys(out.fields) as FieldGroup[]) {
      if (FIELD_ACCESS_ORDER.indexOf(p.fields[g]) > FIELD_ACCESS_ORDER.indexOf(out.fields[g])) out.fields[g] = p.fields[g];
    }
  }
  return out;
}

interface Props { role: Role; roles: Role[]; catalog: RoleCatalog; onDeleted: () => void }

/** Permission grid (feature × action → scope) and field access for one role. Read-only when `edit_block` is set. */
export function RoleEditor({ role, roles, catalog, onDeleted }: Props) {
  const { scopeOf, isSuperAdmin, fields: myFields } = usePermission();
  const { update, remove } = useRoleMutations();
  const [name, setName] = useState(role.name);
  const [description, setDescription] = useState(role.description ?? '');
  const [grants, setGrants] = useState<Record<string, Scope>>(role.grants);
  const [fields, setFields] = useState(role.fields);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const readOnly = !!role.edit_block;
  const inherited = useMemo(() => inheritedOf(role, roles), [role, roles]);
  const parent = roles.find((r) => r.id === role.parent_role_id);

  const actions = useMemo(() => Object.keys(ACTION_LABEL).filter((a) => catalog.features.some((f) => f.actions.includes(a))), [catalog]);
  // Module → submodule (as in the sidebar) → one row per feature / tab.
  const modules = useMemo(() => {
    const out = new Map<string, Map<string, FeatureDef[]>>();
    for (const f of catalog.features) {
      const subs = out.get(f.module) ?? out.set(f.module, new Map()).get(f.module)!;
      (subs.get(f.submodule) ?? subs.set(f.submodule, []).get(f.submodule)!).push(f);
    }
    return [...out].map(([module, subs]) => ({ module, subs: [...subs].map(([name, features]) => ({ name, features })) }));
  }, [catalog]);
  const dirty = name !== role.name || description !== (role.description ?? '') || JSON.stringify(grants) !== JSON.stringify(role.grants)
    || JSON.stringify(fields) !== JSON.stringify(role.fields);

  // Nobody can hand out a scope wider than their own (the server checks this too).
  const maxScope = (key: string) => (isSuperAdmin ? 'all' : scopeOf(key));
  const setGrant = (key: string, value: string) => setGrants((g) => {
    const next = { ...g };
    if (value) next[key] = value as Scope; else delete next[key];
    return next;
  });

  const save = () => update.mutate(
    { id: role.id, input: { name: name.trim(), description: description.trim() || null, grants: Object.entries(grants).map(([key, scope]) => ({ key, scope })), fields } },
    {
      onSuccess: () => { toast.success('Role saved. Changes apply right away.'); setErrors({}); },
      onError: (err) => (err instanceof ApiError && Object.keys(err.errors).length ? setErrors(err.errors) : toast.error(err.message)),
    },
  );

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

      <div className="grid gap-4 md:grid-cols-2">
        <FormField name="role-name" label="Role name" required value={name} onChange={setName} maxLength={100} error={errors.name}
          disabled={readOnly || role.is_system} helperText={role.is_system ? 'System roles keep their name.' : undefined} />
        <FormField name="role-description" label="Description" value={description} onChange={setDescription} maxLength={255} disabled={readOnly} />
      </div>

      <section aria-labelledby="perm-heading" className="space-y-2">
        <h3 id="perm-heading" className="text-[14px] font-semibold">Permissions</h3>
        <p className="text-xs text-muted-foreground">
          Pick how far each action reaches. <b>Own</b> = their own record · <b>Direct reports</b> / <b>All reports</b> = their team · <b>Everyone</b> = all employees.
          {parent && <> Greyed values come from <b>{parent.name}</b>.</>}
        </p>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[900px] border-collapse text-xs">
            <thead className="bg-muted text-left">
              <tr>
                <th scope="col" className="sticky left-0 z-[1] bg-muted px-3 py-2 font-semibold">Feature</th>
                {actions.map((a) => <th key={a} scope="col" className="px-2 py-2 font-semibold">{ACTION_LABEL[a]}</th>)}
              </tr>
            </thead>
            {modules.map(({ module: mod, subs }) => (
              <tbody key={mod}>
                <tr><th colSpan={actions.length + 1} scope="colgroup" className="bg-card px-3 pt-3 pb-1 text-left text-[10.5px] font-semibold tracking-wide text-muted-foreground uppercase">{MODULE_LABEL[mod] ?? mod}</th></tr>
                {subs.flatMap(({ name, features }) => {
                  // A submodule that is a single page (Organization Chart) is one row, without its own heading.
                  const single = features.length === 1 && features[0]!.label === name;
                  return [
                    !single && (
                      <tr key={`sub-${name}`} className="border-t border-border bg-muted/40">
                        <th colSpan={actions.length + 1} scope="colgroup" className="px-3 py-1.5 text-left text-[12px] font-semibold">{name}</th>
                      </tr>
                    ),
                    ...features.map((f) => (
                  <tr key={f.feature} className="border-t border-border">
                    <th scope="row" className={cn('sticky left-0 z-[1] bg-card py-1.5 pr-3 text-left font-medium whitespace-nowrap', single ? 'pl-3' : 'pl-6')}>{f.label}</th>
                    {actions.map((a) => {
                      if (!f.actions.includes(a)) return <td key={a} className="px-2 py-1.5" />;
                      const key = `${f.module}.${f.feature}.${a}`;
                      const from = inherited.grants[key];
                      const mine = maxScope(key);
                      return (
                        <td key={a} className="px-2 py-1.5">
                          <Select size="sm" aria-label={`${f.label}: ${ACTION_LABEL[a]}`} value={grants[key] ?? ''} disabled={readOnly}
                            onChange={(e) => setGrant(key, e.target.value)}
                            className={cn('min-w-[118px]', !grants[key] && 'text-muted-foreground', grants[key] && 'border-primary-line text-primary')}>
                            <option value="">{from ? `${SCOPE_LABEL[from]} (inherited)` : '—'}</option>
                            {SCOPE_ORDER.map((s) => (
                              <option key={s} value={s} disabled={scopeRank(s) > scopeRank(mine) || scopeRank(s) <= scopeRank(from)}>{SCOPE_LABEL[s]}</option>
                            ))}
                          </Select>
                        </td>
                      );
                    })}
                  </tr>
                    )),
                  ];
                })}
              </tbody>
            ))}
          </table>
        </div>
      </section>

      <section aria-labelledby="fields-heading" className="space-y-2">
        <h3 id="fields-heading" className="text-[14px] font-semibold">Employee fields</h3>
        <p className="text-xs text-muted-foreground">Applies to other people's records. Everyone can always view their own details.</p>
        <div className="grid gap-4 md:grid-cols-2">
          {catalog.field_groups.map((g) => (
            <label key={g} className="block space-y-1">
              <span className="text-xs font-semibold">{FIELD_GROUP_LABEL[g].label}</span>
              <Select value={fields[g]} disabled={readOnly} onChange={(e) => setFields((v) => ({ ...v, [g]: e.target.value as FieldAccess }))}>
                {FIELD_ACCESS_ORDER.map((x) => (
                  <option key={x} value={x} disabled={!isSuperAdmin && FIELD_ACCESS_ORDER.indexOf(x) > FIELD_ACCESS_ORDER.indexOf(myFields[g])}>
                    {FIELD_ACCESS_LABEL[x]}{x === 'hidden' && inherited.fields[g] !== 'hidden' ? ` (inherits ${FIELD_ACCESS_LABEL[inherited.fields[g]]})` : ''}
                  </option>
                ))}
              </Select>
              <span className="block text-[11px] text-muted-foreground">{FIELD_GROUP_LABEL[g].help}</span>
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
              onClick={() => { setName(role.name); setDescription(role.description ?? ''); setGrants(role.grants); setFields(role.fields); setErrors({}); }}>Discard</Button>
            <Button onClick={save} disabled={!dirty || update.isPending}>
              {update.isPending ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Save
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog open={confirmDelete} onOpenChange={setConfirmDelete} busy={remove.isPending} confirmLabel="Delete"
        message={`Delete the role "${role.name}"? This cannot be undone.`}
        onConfirm={() => remove.mutate(role.id, {
          onSuccess: () => { toast.success('Role deleted.'); setConfirmDelete(false); onDeleted(); },
          onError: (err) => { toast.error(err.message); setConfirmDelete(false); },
        })} />
    </div>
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
        {role.description}{parentName && <> · Includes everything in <b>{parentName}</b></>}
        {role.auto_rule === 'all_users' && ' · Given to every login.'}
        {role.auto_rule === 'has_direct_reports' && ' · Given to anyone who is someone’s reporting manager.'}
      </p>
    </div>
  );
}
