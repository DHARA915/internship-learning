import { useMemo, useState } from 'react';
import { Check, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { ApiError } from '@/services/http/apiError';
import { cn } from '@/lib/cn';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useOrganizationMutations } from '@/hooks/queries/settings/useOrganization';
import { ORG_CONFIG, toBody, toFormValues, type OptionSource } from '../constants/organization.config';
import type { OrgFormValues, OrgRow, OrgType } from '../types/organization.types';

/** Which row the dialog is for: `'new'` creates, a row edits. */
export type OrgFormTarget = 'new' | OrgRow | null;

/** Create / Update dialog for every Organization list (Horilla "Create Department" modal). */
export function OrgFormDialog({ type, target, onClose }: { type: OrgType; target: OrgFormTarget; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      {target && <Body key={target === 'new' ? 'new' : target.id} type={type} row={target === 'new' ? undefined : target} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ type, row, onClose }: { type: OrgType; row?: OrgRow; onClose: () => void }) {
  const cfg = ORG_CONFIG[type];
  const { create, update } = useOrganizationMutations(type);
  const { data: lookups } = useEmployeeLookups();
  const [values, setValues] = useState<OrgFormValues>(() => toFormValues(type, row));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const saving = create.isPending || update.isPending;

  const options = useMemo<Record<OptionSource, { value: string; label: string }[]>>(() => {
    const depts = new Map((lookups?.departments ?? []).map((d) => [d.id, d.name]));
    return {
      managers: (lookups?.managers ?? []).map((m) => ({ value: String(m.id), label: m.name })),
      departments: (lookups?.departments ?? []).map((d) => ({ value: String(d.id), label: d.name })),
      jobPositions: (lookups?.jobPositions ?? []).map((p) => ({ value: String(p.id), label: `${p.name} (${depts.get(p.department_id ?? 0) ?? '—'})` })),
    };
  }, [lookups]);

  const set = (name: string, v: string | boolean) => {
    setValues((s) => ({ ...s, [name]: v }));
    if (errors[name]) setErrors(({ [name]: _gone, ...rest }) => rest);
  };

  const save = (addAnother: boolean) => {
    const missing = Object.fromEntries(cfg.fields.filter((f) => f.required && !String(values[f.name] ?? '').trim()).map((f) => [f.name, `${f.label} is required`]));
    if (Object.keys(missing).length) { setErrors(missing); return; }
    const body = toBody(type, values);
    const onError = (err: Error) => (err instanceof ApiError && Object.keys(err.errors).length ? setErrors(err.errors) : toast.error(err.message));
    if (row) {
      update.mutate({ id: row.id, body }, { onSuccess: () => { toast.success(`${cfg.noun} updated successfully.`); onClose(); }, onError });
    } else {
      create.mutate(body, {
        onSuccess: () => {
          toast.success(`${cfg.noun} created successfully.`);
          if (!addAnother) return onClose();
          const keep = cfg.keepOnAddAnother;
          setValues({ ...toFormValues(type), ...(keep ? { [keep]: values[keep]! } : {}) });
          setErrors({});
        },
        onError,
      });
    }
  };

  return (
    <DialogContent title={`${row ? 'Update' : 'Create'} ${cfg.noun}`} size={cfg.fields.length > 3 ? 'lg' : 'md'} footer={
      <>
        {!row && <Button variant="outline" disabled={saving} onClick={() => save(true)}>Save and add another</Button>}
        <Button disabled={saving} onClick={() => save(false)}>
          {saving ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Save
        </Button>
      </>
    }>
      <form noValidate className={cn('grid gap-4', cfg.fields.length > 3 && 'sm:grid-cols-2')} onSubmit={(e) => { e.preventDefault(); save(false); }}>
        {cfg.fields.map((f) => {
          const common = { name: f.name, id: `org-${f.name}`, label: f.label, required: f.required, help: f.help, error: errors[f.name], className: cn(f.wide && 'sm:col-span-2') };
          if (f.type === 'checkbox') return <FormField key={f.name} type="checkbox" {...common} value={Boolean(values[f.name])} onChange={(v) => set(f.name, v)} helperText={f.help} help={undefined} />;
          if (f.type === 'select') {
            return <FormField key={f.name} type="select" {...common} value={String(values[f.name] ?? '')} onChange={(v) => set(f.name, v ?? '')}
              options={options[f.options!]} placeholder={`---Choose ${f.label}---`} clearable={!f.required} />;
          }
          return <FormField key={f.name} {...common} value={String(values[f.name] ?? '')} onChange={(v) => set(f.name, v)} maxLength={f.maxLength}
            placeholder={f.label} autoFocus={f.name === 'name'} />;
        })}
        <button type="submit" hidden />
      </form>
    </DialogContent>
  );
}
