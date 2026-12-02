import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '@/lib/api';
import { useApp } from '@/context';
import { FORM_SECTIONS, TABULAR_SECTIONS, type FieldDef, type TabularSectionDef } from '@/lib/fields';
import type { EmployeeDetail, TabularKey, TabularRows } from '@/lib/types';
import Icon from '@/components/Icon';
import { Button } from '@/components/ui/Button';
import { Card, Section } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { FieldError, FormRow, Input, Select, Textarea } from '@/components/ui/Field';
import { ConfirmDialog } from '@/components/ui/Modal';
import { Table, Td, Th } from '@/components/ui/Table';

type Values = Record<string, string>;
interface FormState { values: Values; rows: TabularRows }

const EDITABLE = FORM_SECTIONS.flatMap((s) => s.fields).filter((f) => f.type !== 'computed').map((f) => f.key);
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

  useEffect(() => {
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

  const validate = (): Record<string, string> => {
    const e: Record<string, string> = {};
    for (const s of FORM_SECTIONS) for (const f of s.fields) {
      if (f.required && !v[f.key]?.trim()) e[f.key] = 'This field is required';
    }
    if (v.email && !EMAIL_RE.test(v.email)) e.email = 'Enter a valid email address';
    if (v.personal_email && !EMAIL_RE.test(v.personal_email)) e.personal_email = 'Enter a valid email address';
    if (v.date_of_exit && v.date_of_joining && v.date_of_exit < v.date_of_joining) e.date_of_exit = 'Date of exit cannot be before date of joining';
    return e;
  };

  const focusField = (name?: string) => {
    if (name) document.querySelector<HTMLElement>(`[name="${name}"]`)?.focus();
  };

  const submit = async (andNew: boolean) => {
    setFormError('');
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      setFormError('Please correct the highlighted fields');
      focusField(Object.keys(e)[0]);
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form.values, ...form.rows };
      const saved = isEdit
        ? await api.put<EmployeeDetail>(`/employees/${id}`, payload)
        : await api.post<EmployeeDetail>('/employees', payload);
      toast(isEdit ? 'Record updated successfully' : 'Record added successfully');
      void refreshLookups();
      if (andNew) {
        const b = blank();
        setForm(b);
        setInitial(JSON.stringify(b));
        setErrors({});
        window.scrollTo(0, 0);
      } else {
        setInitial(JSON.stringify(form)); // clear dirty state before navigating
        navigate(`/operations/employees/${saved.id}`);
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setErrors(apiErr.errors ?? {});
      setFormError(apiErr.message);
      focusField(Object.keys(apiErr.errors ?? {})[0]);
    } finally {
      setSaving(false);
    }
  };

  const cancel = () => (dirty ? setConfirmDiscard(true) : navigate(-1));

  if (loading) return <div className="p-16 text-center text-ink-muted">Loading…</div>;

  const renderField = (f: FieldDef) => {
    const err = errors[f.key];
    const common = { id: `f-${f.key}`, name: f.key, state: err ? ('invalid' as const) : ('default' as const) };
    let input;
    if (f.type === 'computed') {
      const value = f.key === 'age' ? age(v.date_of_birth) : experience(v.date_of_joining, v.date_of_exit);
      input = <Input {...common} value={value} readOnly disabled placeholder="Auto calculated" />;
    } else if (f.type === 'picklist' || f.type === 'lookup') {
      const opts = f.type === 'lookup' && f.source
        ? (f.source === 'employees' ? managerOptions : lookups[f.source]).map((o) => ({ value: String(o.id), label: o.name }))
        : (meta.picklists?.[f.key] ?? []).map((o) => ({ value: o, label: o }));
      input = (
        <Select {...common} value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)}>
          <option value="">-Select-</option>
          {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      );
    } else if (f.type === 'textarea') {
      input = <Textarea {...common} rows={3} value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />;
    } else {
      input = (
        <Input {...common} type={f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : 'text'}
          placeholder={f.placeholder} value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
      );
    }
    return <FormRow key={f.key} label={f.label} htmlFor={`f-${f.key}`} required={f.required} error={err}>{input}</FormRow>;
  };

  return (
    <div className="mx-auto max-w-[1100px]">
      <div className="mb-3 flex items-center gap-2">
        <Button variant="ghost" size="iconSm" onClick={cancel} aria-label="Back"><Icon name="chevronLeft" size={18} /></Button>
        <h2 className="text-xl font-bold">{isEdit ? 'Edit Employee' : 'Add Employee'}</h2>
      </div>

      {formError && <Alert className="mb-3">{formError}</Alert>}

      <form onSubmit={(e) => { e.preventDefault(); void submit(false); }} noValidate>
        {FORM_SECTIONS.map((s) => (
          <Section key={s.title} title={s.title}>
            <div className="grid grid-cols-1 gap-x-10 gap-y-3.5 md:grid-cols-2">{s.fields.map(renderField)}</div>
          </Section>
        ))}

        {TABULAR_SECTIONS.map((t) => (
          <TabularSection key={t.key} section={t} rows={form.rows[t.key] as unknown as Row[]} errors={errors}
            picklists={meta.picklists} onChange={(rows) => setRows(t.key, rows as never)} />
        ))}

        <Card className="sticky bottom-0 z-[5] flex justify-center gap-2 p-3 shadow-bar">
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Submit'}</Button>
          {!isEdit && <Button variant="secondary" disabled={saving} onClick={() => void submit(true)}>Submit and New</Button>}
          <Button variant="secondary" onClick={cancel} disabled={saving}>Cancel</Button>
        </Card>
      </form>

      {confirmDiscard && (
        <ConfirmDialog
          title="Discard changes?"
          message="You have unsaved changes. Are you sure you want to leave this page? Your changes will be lost."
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
            <Th variant="tabular" className="w-10" aria-label="Remove" />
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
                      <input type="checkbox" className="mt-2" checked={!!r[c.key]} aria-label={c.label}
                        onChange={(e) => update(i, c.key, e.target.checked)} />
                    ) : c.type === 'picklist' ? (
                      <Select state={state} value={val} aria-label={c.label} onChange={(e) => update(i, c.key, e.target.value)}>
                        <option value="">-Select-</option>
                        {(picklists[c.key] ?? []).map((o) => <option key={o}>{o}</option>)}
                      </Select>
                    ) : c.type === 'textarea' ? (
                      <Textarea state={state} rows={1} value={val} aria-label={c.label} onChange={(e) => update(i, c.key, e.target.value)} />
                    ) : (
                      <Input state={state} type={c.type === 'date' ? 'date' : 'text'} value={val} aria-label={c.label}
                        onChange={(e) => update(i, c.key, e.target.value)} />
                    )}
                    <FieldError>{err}</FieldError>
                  </Td>
                );
              })}
              <Td variant="tabular" className="w-10 text-center">
                <Button variant="ghostDanger" size="iconSm" onClick={() => remove(i)} aria-label="Remove row"><Icon name="trash" /></Button>
              </Td>
            </tr>
          ))}
          {!rows.length && (
            <tr><Td variant="tabular" colSpan={section.columns.length + 1} className="text-center text-ink-muted">No rows added</Td></tr>
          )}
        </tbody>
      </Table>
      <Button variant="link" className="mt-2.5" onClick={add}><Icon name="plus" size={14} /> Add Row</Button>
    </Section>
  );
}
