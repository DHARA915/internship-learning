import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Controller, useForm, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, Check, LoaderCircle } from 'lucide-react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { ApiError } from '@/services/http/apiError';
import { COUNTRIES } from '@/constants/countries';
import { useStates } from '@/hooks/common/useStates';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { employeeFormSchema, STEP_FIELDS, type EmployeeFormValues } from '../schemas/employee.schema';
import type { EmployeeLookups, PhotoChange } from '../types/employee.types';
import { PhotoPicker } from './PhotoPicker';

type Path = FieldPath<EmployeeFormValues>;
interface Field {
  name: Path; label: string; type?: 'text' | 'email' | 'date' | 'number' | 'textarea' | 'select' | 'multiselect'; required?: boolean;
  options?: { value: string; label: string }[]; wide?: boolean; placeholder?: string;
  /** Field to clear when this one changes (Country → State). */
  clears?: Path;
  disabled?: boolean;
  emptyText?: string;
}
interface SectionDef { title: string; fields: Field[] }

const STEPS = ['Personal Information', 'Work Information', 'Bank Information'] as const;
const opt = (list: string[]) => list.map((v) => ({ value: v, label: v }));
const named = (list?: { id: number; name: string }[]) => (list ?? []).map((o) => ({ value: String(o.id), label: o.name }));

const stepPill = cva('flex items-center gap-2 rounded-full text-xs font-medium whitespace-nowrap transition-colors', {
  variants: { state: { active: 'bg-primary px-4 py-1.5 text-white', done: 'px-2 py-1.5 text-primary hover:bg-accent', idle: 'px-2 py-1.5 text-muted-foreground hover:text-foreground' } },
});
const stepNum = cva('grid size-5 place-items-center rounded-full border text-[10px]', {
  variants: { state: { active: 'border-white', done: 'border-primary bg-primary text-white', idle: 'border-input' } },
});

interface Props {
  mode: 'create' | 'edit';
  defaultValues: EmployeeFormValues;
  lookups: EmployeeLookups | undefined;
  employeeId?: number;
  currentPhoto?: string | null;
  saving: boolean;
  onSubmit: (values: EmployeeFormValues, andNew: boolean, photo: PhotoChange) => Promise<void>;
  onCancel: () => void;
}

/** Horilla 3-step employee wizard: Personal → Work → Bank. Each step is validated before moving on. */
export function EmployeeFormWizard({ mode, defaultValues, lookups, employeeId, currentPhoto = null, saving, onSubmit, onCancel }: Props) {
  const [step, setStep] = useState(0);
  const [formError, setFormError] = useState('');
  const [discardOpen, setDiscardOpen] = useState(false);
  const [photo, setPhoto] = useState<PhotoChange>(null);
  const form = useForm<EmployeeFormValues>({ resolver: zodResolver(employeeFormSchema), defaultValues, mode: 'onTouched' });
  const { register, control: formControl, handleSubmit, trigger, setError, watch, setValue, reset, formState: { errors, isDirty } } = form;
  useEffect(() => { reset(defaultValues); }, [defaultValues, reset]);

  const personalCountry = watch('personal.country');
  const bankCountry = watch('bank.country');
  const personalStates = useStates(personalCountry || undefined);
  const bankStates = useStates(bankCountry || undefined);
  const dept = watch('work.department_id');
  const pos = watch('work.job_position_id');
  const sections = useMemo<SectionDef[][]>(() => {
    const positions = (lookups?.jobPositions ?? []).filter((p) => !dept || String(p.department_id) === dept);
    const roles = (lookups?.jobRoles ?? []).filter((r) => !pos || String(r.job_position_id) === pos);
    const managers = (lookups?.managers ?? []).filter((x) => x.id !== employeeId);
    const countries = opt(COUNTRIES);
    /** State options for a country; keeps a saved value that is not in the list (e.g. older free text). */
    const stateField = (name: Path, country: string, list: string[] | undefined, loading: boolean): Field => {
      const current = (watch(name) as string) || '';
      const states = list ?? [];
      return {
        name, label: 'State', type: 'select', disabled: !country,
        options: opt(current && !states.includes(current) ? [current, ...states] : states),
        placeholder: !country ? 'Select country first' : loading ? 'Loading states...' : 'Select state...',
        emptyText: 'No states for this country',
      };
    };
    return [
      [
        { title: 'Basic Identity', fields: [
          { name: 'personal.badge_id', label: 'Badge ID', placeholder: 'e.g. EMP0031' },
          { name: 'personal.first_name', label: 'First Name', required: true },
          { name: 'personal.last_name', label: 'Last Name' },
          { name: 'personal.email', label: 'Email', type: 'email' },
          { name: 'personal.phone', label: 'Phone' },
          { name: 'personal.gender', label: 'Gender', type: 'select', options: opt(['Male', 'Female', 'Other']) },
        ] },
        { title: 'Contact & Address', fields: [
          { name: 'personal.address', label: 'Address', type: 'textarea', wide: true },
          { name: 'personal.country', label: 'Country', type: 'select', options: countries, clears: 'personal.state' },
          stateField('personal.state', personalCountry, personalStates.data, personalStates.isFetching),
          { name: 'personal.city', label: 'City' },
          { name: 'personal.zip', label: 'Zip' },
        ] },
        { title: 'Personal Details', fields: [
          { name: 'personal.dob', label: 'Date of Birth', type: 'date' },
          { name: 'personal.qualification', label: 'Qualification' },
          { name: 'personal.experience', label: 'Experience', type: 'number' },
          { name: 'personal.marital_status', label: 'Marital Status', type: 'select', options: opt(['Single', 'Married', 'Divorced']) },
          { name: 'personal.children', label: 'Children', type: 'number' },
        ] },
        { title: 'Emergency Contact', fields: [
          { name: 'personal.emergency_contact', label: 'Emergency Contact' },
          { name: 'personal.emergency_contact_name', label: 'Emergency Contact Name' },
          { name: 'personal.emergency_contact_relation', label: 'Emergency Contact Relation' },
        ] },
      ],
      [
        { title: 'Position', fields: [
          { name: 'work.department_id', label: 'Department', type: 'select', options: named(lookups?.departments) },
          { name: 'work.job_position_id', label: 'Job Position', type: 'select', options: named(positions) },
          { name: 'work.job_role_id', label: 'Job Role', type: 'select', options: named(roles) },
        ] },
        { title: 'Employment Details', fields: [
          { name: 'work.work_type_id', label: 'Work Type', type: 'select', options: named(lookups?.workTypes) },
          { name: 'work.employee_type_id', label: 'Employee Type', type: 'select', options: named(lookups?.employeeTypes) },
          { name: 'work.shift_id', label: 'Shift', type: 'select', options: named(lookups?.shifts) },
          { name: 'work.company_id', label: 'Company', type: 'select', options: named(lookups?.companies) },
        ] },
        { title: 'Reporting & Location', fields: [
          { name: 'work.reporting_manager_id', label: 'Reporting Manager', type: 'select', options: named(managers) },
          { name: 'work.location', label: 'Work Location' },
          { name: 'work.tag_ids', label: 'Tags', type: 'multiselect', options: named(lookups?.tags) },
        ] },
        { title: 'Contact & Compensation', fields: [
          { name: 'work.email', label: 'Email', type: 'email' },
          { name: 'work.mobile', label: 'Work Phone' },
          { name: 'work.date_joining', label: 'Joining Date', type: 'date' },
          { name: 'work.contract_end_date', label: 'Contract End Date', type: 'date' },
        ] },
      ],
      [
        { title: 'Account Information', fields: [
          { name: 'bank.bank_name', label: 'Bank Name', required: true },
          { name: 'bank.account_number', label: 'Account Number', required: true },
          { name: 'bank.branch', label: 'Branch', required: true },
          { name: 'bank.bank_code_1', label: 'Bank Code #1', required: true },
          { name: 'bank.bank_code_2', label: 'Bank Code #2' },
        ] },
        { title: 'Bank Address', fields: [
          { name: 'bank.address', label: 'Address', type: 'textarea', wide: true, required: true },
          { name: 'bank.country', label: 'Country', type: 'select', options: countries, clears: 'bank.state' },
          stateField('bank.state', bankCountry, bankStates.data, bankStates.isFetching),
          { name: 'bank.city', label: 'City' },
        ] },
      ],
    ];
  }, [lookups, dept, pos, employeeId, personalCountry, bankCountry, personalStates.data, personalStates.isFetching, bankStates.data, bankStates.isFetching, watch]);

  const errorOf = (name: Path) => name.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], errors) as { message?: string } | undefined;

  const goTo = async (target: number) => {
    if (target > step) {
      for (let i = step; i < target; i++) {
        if (!(await trigger(STEP_FIELDS[i]))) { setStep(i); setFormError('Please correct the highlighted fields'); return; }
      }
    }
    setFormError('');
    setStep(target);
    window.scrollTo({ top: 0 });
  };

  const submit = (andNew: boolean) => handleSubmit(async (values) => {
    setFormError('');
    try {
      await onSubmit(values, andNew, photo);
      if (andNew) { reset(defaultValues); setStep(0); setPhoto(null); }
    } catch (err) {
      const apiErr = err as ApiError;
      const fieldErrors = apiErr instanceof ApiError ? Object.entries(apiErr.errors) : [];
      for (const [path, message] of fieldErrors) setError(path as Path, { message });
      const first = fieldErrors[0]?.[0];
      if (first) setStep(Math.max(0, STEP_FIELDS.indexOf(first.split('.')[0] as never)));
      setFormError(apiErr.message);
    }
  }, (errs) => {
    const firstStep = STEP_FIELDS.findIndex((k) => errs[k]);
    if (firstStep >= 0) setStep(firstStep);
    setFormError('Please correct the highlighted fields');
  });

  const renderField = (f: Field): ReactNode => {
    const err = errorOf(f.name)?.message;
    const state = err ? 'invalid' : 'default';
    const id = f.name.replace('.', '-');
    let control: ReactNode;
    if (f.type === 'select') {
      control = (
        <Controller control={formControl} name={f.name} render={({ field }) => (
          <Combobox ref={field.ref} id={id} name={field.name} look="form" state={state} aria-label={f.label} disabled={f.disabled}
            value={(field.value as string) ?? ''} onBlur={field.onBlur}
            onChange={(v) => {
              if (f.clears && v !== field.value) setValue(f.clears, '' as never, { shouldDirty: true });
              field.onChange(v);
            }}
            options={f.options ?? []} placeholder={f.placeholder ?? `Select ${f.label.toLowerCase()}...`} emptyText={f.emptyText} />
        )} />
      );
    } else if (f.type === 'multiselect') {
      const value = (watch(f.name) as string[]) ?? [];
      control = (
        <div id={id} className="flex min-h-9 flex-wrap gap-1.5 rounded-md border border-input bg-card p-1.5" role="group" aria-label={f.label}>
          {f.options?.map((o) => {
            const on = value.includes(o.value);
            return (
              <button key={o.value} type="button" aria-pressed={on}
                onClick={() => setValue(f.name, (on ? value.filter((v) => v !== o.value) : [...value, o.value]) as never, { shouldDirty: true })}
                className={cn('rounded-full border px-2.5 py-0.5 text-xs transition-colors', on ? 'border-primary bg-accent text-primary' : 'border-input text-text-soft hover:border-primary-line')}>
                {o.label}
              </button>
            );
          })}
        </div>
      );
    } else if (f.type === 'textarea') {
      control = <Textarea id={id} rows={2} state={state} placeholder={f.label} {...register(f.name)} />;
    } else {
      control = <Input id={id} type={f.type ?? 'text'} min={f.type === 'number' ? 0 : undefined} state={state} placeholder={f.placeholder ?? f.label} {...register(f.name)} />;
    }
    return (
      <div key={f.name} className={cn('min-w-0', f.wide && 'sm:col-span-2 lg:col-span-3')}>
        <label htmlFor={id} className="mb-1.5 block text-xs font-medium">{f.label}{f.required && <span className="ml-0.5 text-primary">*</span>}</label>
        {control}
        {err && <p role="alert" className="mt-1 text-xs text-destructive">{err}</p>}
      </div>
    );
  };

  const last = step === STEPS.length - 1;
  return (
    <div className="mx-auto max-w-[1184px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-card px-6 py-3 shadow-card">
        <div className="flex items-center gap-4">
          <button type="button" aria-label="Back" onClick={() => (isDirty || photo ? setDiscardOpen(true) : onCancel())}
            className="grid size-10 place-items-center rounded-full border border-border hover:border-primary hover:text-primary"><ArrowLeft className="size-[18px]" /></button>
          <div>
            <h1 className="text-lg font-semibold text-text-strong">{mode === 'create' ? 'Add New Employee' : 'Edit Employee'}</h1>
            <p className="mt-0.5 text-xs text-muted-foreground">{mode === 'create' ? 'Enter the details to create a new employee profile.' : 'Update the details of this employee profile.'}</p>
          </div>
        </div>
        <ol className="flex flex-wrap items-center gap-2" aria-label="Steps">
          {STEPS.map((t, i) => {
            const state = i === step ? 'active' : i < step ? 'done' : 'idle';
            return (
              <li key={t} className="flex items-center gap-2">
                {i > 0 && <span aria-hidden className="hidden h-px w-10 bg-primary-line sm:block" />}
                <button type="button" className={stepPill({ state })} aria-current={i === step ? 'step' : undefined} onClick={() => void goTo(i)}>
                  <span className={stepNum({ state })}>{i < step ? <Check className="size-3" /> : i + 1}</span>{t}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {formError && <p role="alert" className="rounded-md border border-destructive/30 border-l-4 border-l-destructive bg-danger-soft px-3 py-2.5 text-xs text-destructive">{formError}</p>}

      <form noValidate className="rounded-2xl bg-card px-6 py-5 shadow-card" onSubmit={(e) => { e.preventDefault(); if (last) void submit(false)(); else void goTo(step + 1); }}>
        <div className="flex flex-col-reverse gap-6 lg:flex-row">
          <div className="min-w-0 flex-1">
            {sections[step]!.map((sec) => (
              <section key={sec.title} className="mb-5 rounded-md border border-border">
                <h3 className="rounded-t-md bg-muted p-3 text-base font-semibold text-text-body">{sec.title}</h3>
                <div className="grid grid-cols-1 gap-x-4 gap-y-3 p-3 sm:grid-cols-2 lg:grid-cols-3">{sec.fields.map(renderField)}</div>
              </section>
            ))}
            {step === 2 && <p className="-mt-2 mb-4 text-xs text-muted-foreground">Bank details are optional — leave every field empty to skip this step.</p>}
          </div>
          {step === 0 && <PhotoPicker current={currentPhoto} value={photo} onChange={setPhoto} />}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <Button variant="secondary" disabled={saving} onClick={() => (isDirty || photo ? setDiscardOpen(true) : onCancel())}>Cancel</Button>
          <div className="flex flex-wrap gap-2">
            {step > 0 && <Button variant="outline" disabled={saving} onClick={() => void goTo(step - 1)}><ArrowLeft className="size-3.5" /> Previous</Button>}
            {!last && <Button type="submit">Next <ArrowRight className="size-3.5" /></Button>}
            {mode === 'edit' && !last && <Button variant="outlinePrimary" disabled={saving} onClick={() => void submit(false)()}><Check className="size-3.5" /> Save</Button>}
            {last && mode === 'create' && <Button variant="outline" disabled={saving} onClick={() => void submit(true)()}>Save &amp; Add Another</Button>}
            {last && <Button type="submit" disabled={saving}>{saving ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} {saving ? 'Saving…' : 'Save'}</Button>}
          </div>
        </div>
      </form>
      <ConfirmDialog open={discardOpen} onOpenChange={setDiscardOpen} title="Discard changes?" confirmLabel="Discard"
        message="You have unsaved changes. If you leave this page they will be lost." onConfirm={() => { setDiscardOpen(false); onCancel(); }} />
    </div>
  );
}
