import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { api, ApiError } from '@/lib/api';
import { useApp } from '@/context';
import { FORM_SECTIONS, TABULAR_SECTIONS, type FieldDef, type TabularSectionDef } from '@/lib/fields';
import type { EmployeeDetail, TabularKey, TabularRows } from '@/lib/types';
import Icon from '@/components/Icon';
import { Button } from '@/components/ui/Button';
import { Card, Section } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Avatar } from '@/components/ui/Avatar';
import { FieldError, FormRow, Input, Select, Textarea } from '@/components/ui/Field';
import { ConfirmDialog } from '@/components/ui/Modal';
import { Table, Td, Th } from '@/components/ui/Table';

type Values = Record<string, string>;
interface FormState { values: Values; rows: TabularRows }

const ALL_FIELDS = FORM_SECTIONS.flatMap((s) => s.fields);
const FIELD = Object.fromEntries(ALL_FIELDS.map((f) => [f.key, f])) as Record<string, FieldDef>;
const EDITABLE = ALL_FIELDS.filter((f) => f.type !== 'computed').map((f) => f.key);

/** Wizard layout (Horilla: Personal → Work → Bank; here Personal → Work → Experience & Education). */
const STEPS: { title: string; sections: { title: string; fields: string[] }[]; tabular?: boolean }[] = [
  {
    title: 'Personal Information',
    sections: [
      { title: 'Basic Identity', fields: ['employee_id', 'first_name', 'last_name', 'nick_name', 'email', 'gender'] },
      { title: 'Contact & Address', fields: ['work_phone', 'extension', 'personal_mobile', 'personal_email', 'seating_location', 'tags', 'present_address', 'permanent_address'] },
      { title: 'Personal Details', fields: ['date_of_birth', 'age', 'marital_status', 'about_me', 'expertise'] },
      { title: 'Identity Information', fields: ['uan', 'pan', 'aadhaar'] },
    ],
  },
  {
    title: 'Work Information',
    sections: [
      { title: 'Work Details', fields: ['department_id', 'designation_id', 'location_id', 'role', 'employment_type', 'employee_status', 'source_of_hire', 'date_of_joining', 'current_experience'] },
      { title: 'Hierarchy', fields: ['reporting_manager_id'] },
      { title: 'Separation', fields: ['date_of_exit'] },
    ],
  },
  { title: 'Experience & Education', sections: [], tabular: true },
];

const stepOf = (key: string): number => {
  const [base] = key.split('.');
  if (TABULAR_SECTIONS.some((t) => t.key === base)) return 2;
  const i = STEPS.findIndex((s) => s.sections.some((sec) => sec.fields.includes(key)));
  return i < 0 ? 0 : i;
};

const blank = (): FormState => ({
  values: { ...Object.fromEntries(EDITABLE.map((k) => [k, ''])), employee_status: 'Active' },
  rows: { work_experience: [], education: [], dependents: [] },
});

function experience(from: string, to: string): string {
  if (!from) return '';
  const a = new Date(from);
  const b = to ? new Date(to) : new Date();
  if (Number.isNaN(a.getTime()) || b < a) return '';
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) months -= 1;
  return `${Math.floor(months / 12)} year(s) ${months % 12} month(s)`;
}
function age(dob: string): string {
  if (!dob) return '';
  const d = new Date(dob);
  const n = new Date();
  let y = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) y -= 1;
  return y >= 0 ? String(y) : '';
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const stepPill = cva('flex items-center gap-2 whitespace-nowrap rounded-full text-xs font-medium transition-colors', {
  variants: {
    state: {
      active: 'bg-primary px-4 py-1.5 text-white',
      done: 'px-2 py-1.5 text-primary hover:bg-primary-soft',
      idle: 'px-2 py-1.5 text-ink-muted hover:text-ink',
    },
  },
});
const stepNum = cva('grid h-5 w-5 place-items-center rounded-full border text-[10px]', {
  variants: { state: { active: 'border-white', done: 'border-primary bg-primary text-white', idle: 'border-line-field' } },
});

export default function EmployeeForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { meta, lookups, toast, refreshLookups } = useApp();

  const [form, setForm] = useState<FormState>(blank);
  const [initial, setInitial] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [formError, setFormError] = useState('');
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
    if (!isEdit) { const b = blank(); setForm(b); setInitial(JSON.stringify(b)); return; }
    setLoading(true);
    api.get<EmployeeDetail>(`/employees/${id}`).then((e) => {
      const rec = e as unknown as Record<string, unknown>;
      const f: FormState = {
        values: Object.fromEntries(EDITABLE.map((k) => [k, rec[k] == null ? '' : String(rec[k])])),
        rows: { work_experience: e.work_experience, education: e.education, dependents: e.dependents },
      };
      setForm(f);
      setInitial(JSON.stringify(f));
    }).catch((err: Error) => { toast(err.message, 'error'); navigate('/operations/employees'); })
      .finally(() => setLoading(false));
  }, [id, isEdit, navigate, toast]);

  const dirty = initial !== null && JSON.stringify(form) !== initial;
  useEffect(() => {
    if (!dirty) return undefined;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const v = form.values;
  const set = (key: string, value: string) => {
    setForm((f) => ({ ...f, values: { ...f.values, [key]: value } }));
    if (errors[key]) setErrors(({ [key]: _, ...rest }) => rest);
  };
  const setRows = <K extends TabularKey>(key: K, rows: TabularRows[K]) => setForm((f) => ({ ...f, rows: { ...f.rows, [key]: rows } }));

  const managerOptions = useMemo(() => lookups.employees.filter((e) => String(e.id) !== String(id)), [lookups.employees, id]);

  /** Client-side checks for the given steps. */
  const validate = (steps: number[]): Record<string, string> => {
    const keys = new Set(steps.flatMap((i) => STEPS[i].sections.flatMap((s) => s.fields)));
    const e: Record<string, string> = {};
    for (const f of ALL_FIELDS) {
      if (keys.has(f.key) && f.required && !v[f.key]?.trim()) e[f.key] = 'This field is required';
    }
    if (keys.has('email') && v.email && !EMAIL_RE.test(v.email)) e.email = 'Enter a valid email address';
    if (keys.has('personal_email') && v.personal_email && !EMAIL_RE.test(v.personal_email)) e.personal_email = 'Enter a valid email address';
    if (keys.has('date_of_exit') && v.date_of_exit && v.date_of_joining && v.date_of_exit < v.date_of_joining) {
      e.date_of_exit = 'Date of exit cannot be before date of joining';
    }
    return e;
  };

  const focusField = (name?: string) => {
    if (name) setTimeout(() => document.querySelector<HTMLElement>(`[name="${name}"]`)?.focus(), 0);
  };

  const goTo = (target: number) => {
    if (target > step) {
      const e = validate(Array.from({ length: target - step }, (_, i) => step + i));
      if (Object.keys(e).length) {
        setErrors((prev) => ({ ...prev, ...e }));
        const first = Object.keys(e)[0];
        setStep(stepOf(first));
        setFormError('Please correct the highlighted fields');
        focusField(first);
        return;
      }
    }
    setFormError('');
    setStep(target);
    window.scrollTo(0, 0);
  };

  const submit = async (andNew: boolean) => {
    setFormError('');
    const e = validate([0, 1, 2]);
    setErrors(e);
    if (Object.keys(e).length) {
      const first = Object.keys(e)[0];
      setStep(stepOf(first));
      setFormError('Please correct the highlighted fields');
      focusField(first);
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form.values, ...form.rows };
      const saved = isEdit
        ? await api.put<EmployeeDetail>(`/employees/${id}`, payload)
        : await api.post<EmployeeDetail>('/employees', payload);
      toast(isEdit ? 'Employee updated successfully.' : 'Employee created successfully.');
      void refreshLookups();
      if (andNew) {
        const b = blank();
        setForm(b);
        setInitial(JSON.stringify(b));
        setErrors({});
        setStep(0);
        window.scrollTo(0, 0);
      } else {
        setInitial(JSON.stringify(form)); // clear dirty state before navigating
        navigate(`/operations/employees/${saved.id}`);
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setErrors(apiErr.errors ?? {});
      setFormError(apiErr.message);
      const first = Object.keys(apiErr.errors ?? {})[0];
      if (first) { setStep(stepOf(first)); focusField(first); }
    } finally {
      setSaving(false);
    }
  };

  const cancel = () => (dirty ? setConfirmDiscard(true) : navigate(-1));

  if (loading) return <div className="p-16 text-center text-ink-soft">Loading…</div>;

  const renderField = (key: string) => {
    const f = FIELD[key];
    const err = errors[f.key];
    const state = err ? ('invalid' as const) : ('default' as const);
    const common = { id: `f-${f.key}`, name: f.key, state };
    let input: ReactNode;
    if (f.type === 'computed') {
      const value = f.key === 'age' ? age(v.date_of_birth) : experience(v.date_of_joining, v.date_of_exit);
      input = <Input {...common} value={value} readOnly disabled placeholder="Auto calculated" />;
    } else if (f.type === 'picklist' || f.type === 'lookup') {
      const opts = f.type === 'lookup' && f.source
        ? (f.source === 'employees' ? managerOptions : lookups[f.source]).map((o) => ({ value: String(o.id), label: o.name }))
        : (meta.picklists?.[f.key] ?? []).map((o) => ({ value: o, label: o }));
      input = (
        <Select {...common} value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)}>
          <option value="">---------</option>
          {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      );
    } else if (f.type === 'textarea') {
      input = <Textarea {...common} rows={2} placeholder={f.label} value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />;
    } else {
      input = (
        <Input {...common} type={f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : 'text'}
          placeholder={f.placeholder ?? f.label} value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
      );
    }
    return (
      <FormRow key={f.key} label={f.label} htmlFor={`f-${f.key}`} required={f.required} error={err}
        className={f.type === 'textarea' ? 'sm:col-span-2 lg:col-span-3' : undefined}>
        {input}
      </FormRow>
    );
  };

  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  return (
    <div className="mx-auto max-w-[1184px] space-y-5">
      {/* Header card with stepper */}
      <Card look="panel" className="flex flex-wrap items-center justify-between gap-4 py-3">
        <div className="flex items-center gap-4">
          <button type="button" onClick={cancel} aria-label="Back"
            className="grid h-10 w-10 place-items-center rounded-full border border-line-card text-ink hover:border-primary hover:text-primary">
            <Icon name="arrowLeft" size={18} />
          </button>
          <div>
            <h1 className="text-lg font-semibold text-ink-strong">{isEdit ? 'Edit Employee' : 'Add New Employee'}</h1>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isEdit ? 'Update the details of this employee profile.' : 'Enter the details to create a new employee profile.'}
            </p>
          </div>
        </div>
        <ol className="flex flex-wrap items-center gap-2" aria-label="Steps">
          {STEPS.map((s, i) => {
            const state = i === step ? 'active' : i < step ? 'done' : 'idle';
            return (
              <li key={s.title} className="flex items-center gap-2">
                {i > 0 && <span className="hidden h-px w-10 bg-primary-line sm:block" aria-hidden />}
                <button type="button" className={stepPill({ state })} onClick={() => goTo(i)} aria-current={i === step ? 'step' : undefined}>
                  <span className={stepNum({ state })}>{i < step ? <Icon name="check" size={11} /> : i + 1}</span>
                  {s.title}
                </button>
              </li>
            );
          })}
        </ol>
      </Card>

      {formError && <Alert>{formError}</Alert>}

      <Card look="panel">
        <form onSubmit={(e) => { e.preventDefault(); if (last) void submit(false); else goTo(step + 1); }} noValidate>
          <div className="flex flex-col-reverse gap-6 lg:flex-row">
            <div className="min-w-0 flex-1">
              {current.sections.map((sec) => (
                <Section key={sec.title} title={sec.title}>
                  <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">{sec.fields.map(renderField)}</div>
                </Section>
              ))}
              {current.tabular && TABULAR_SECTIONS.map((t) => (
                <TabularSection key={t.key} section={t} rows={form.rows[t.key] as unknown as Row[]} errors={errors}
                  picklists={meta.picklists} onChange={(rows) => setRows(t.key, rows as never)} />
              ))}
            </div>
            {step === 0 && (
              <div className="flex shrink-0 flex-col items-center lg:w-[140px]">
                <div className="grid h-36 w-32 place-items-center rounded-xl border-2 border-dashed border-line-photo bg-surface-photo">
                  <Avatar size="xl" alt="Employee photo" />
                </div>
                <p className="mt-2 max-w-[128px] text-center text-xxs text-ink-muted">Photo upload is not available yet</p>
              </div>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-line-card pt-4">
            <Button variant="secondary" onClick={cancel} disabled={saving}>Cancel</Button>
            <div className="flex flex-wrap gap-2">
              {step > 0 && (
                <Button variant="outline" onClick={() => goTo(step - 1)} disabled={saving}><Icon name="arrowLeft" size={14} /> Previous</Button>
              )}
              {!last && <Button type="submit">Next <Icon name="arrowRight" size={14} /></Button>}
              {last && !isEdit && (
                <Button variant="outline" disabled={saving} onClick={() => void submit(true)}>Save &amp; Add Another</Button>
              )}
              {(last || isEdit) && (
                <Button type={last ? 'submit' : 'button'} disabled={saving} onClick={last ? undefined : () => void submit(false)}>
                  <Icon name="check" size={14} /> {saving ? 'Saving…' : 'Save'}
                </Button>
              )}
            </div>
          </div>
        </form>
      </Card>

      {confirmDiscard && (
        <ConfirmDialog
          title="Discard changes?"
          message="You have unsaved changes. If you leave this page they will be lost."
          confirmLabel="Discard"
          onConfirm={() => { setInitial(JSON.stringify(form)); setConfirmDiscard(false); navigate(-1); }}
          onCancel={() => setConfirmDiscard(false)}
        />
      )}
    </div>
  );
}

type Row = Record<string, string | boolean | number | undefined>;

interface TabularProps {
  section: TabularSectionDef; rows: Row[]; errors: Record<string, string>;
  picklists: Record<string, string[]>; onChange: (rows: Row[]) => void;
}

function TabularSection({ section, rows, errors, picklists, onChange }: TabularProps) {
  const add = () => onChange([...rows, Object.fromEntries(section.columns.map((c) => [c.key, c.type === 'checkbox' ? false : '']))]);
  const remove = (i: number) => onChange(rows.filter((_, j) => j !== i));
  const update = (i: number, key: string, val: string | boolean) => onChange(rows.map((r, j) => (j === i ? { ...r, [key]: val } : r)));

  return (
    <Section title={section.title}>
      <Table variant="tabular">
        <thead>
          <tr>
            {section.columns.map((c) => <Th key={c.key} variant="tabular">{c.label}</Th>)}
            <Th variant="tabular" className="w-12" aria-label="Remove" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {section.columns.map((c) => {
                const err = errors[`${section.key}.${i}.${c.key}`];
                const state = err ? 'invalid' : 'default';
                const val = r[c.key] == null ? '' : String(r[c.key]);
                return (
                  <Td key={c.key} variant="tabular">
                    {c.type === 'checkbox' ? (
                      <input type="checkbox" className="mt-2.5" checked={!!r[c.key]} aria-label={c.label}
                        onChange={(e) => update(i, c.key, e.target.checked)} />
                    ) : c.type === 'picklist' ? (
                      <Select state={state} value={val} aria-label={c.label} onChange={(e) => update(i, c.key, e.target.value)}>
                        <option value="">---------</option>
                        {(picklists[c.key] ?? []).map((o) => <option key={o}>{o}</option>)}
                      </Select>
                    ) : c.type === 'textarea' ? (
                      <Textarea state={state} rows={1} className="min-h-9" value={val} aria-label={c.label} onChange={(e) => update(i, c.key, e.target.value)} />
                    ) : (
                      <Input state={state} type={c.type === 'date' ? 'date' : 'text'} value={val} aria-label={c.label}
                        onChange={(e) => update(i, c.key, e.target.value)} />
                    )}
                    <FieldError>{err}</FieldError>
                  </Td>
                );
              })}
              <Td variant="tabular" className="w-12 text-center">
                <Button variant="iconDanger" size="row" className="mt-1" onClick={() => remove(i)} aria-label="Remove row"><Icon name="trash" size={14} /></Button>
              </Td>
            </tr>
          ))}
          {!rows.length && (
            <tr><Td variant="tabular" colSpan={section.columns.length + 1} className={cn('py-4 text-center text-xs text-ink-muted')}>No rows added</Td></tr>
          )}
        </tbody>
      </Table>
      <Button variant="link" className="mt-3 text-xs font-medium" onClick={add}><Icon name="plus" size={13} /> Add Row</Button>
    </Section>
  );
}
