import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { Controller, useForm, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Info, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/cn';
import { ApiError } from '@/services/http/apiError';
import { paths } from '@/routes/paths';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useContract, useContractMutations } from '@/hooks/queries/payroll/useContracts';
import { PageLoader } from '@/components/common/PageLoader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { contractFormSchema, emptyContractForm, type ContractFormValues } from '../schemas/contract.schema';
import { toContractFormValues } from '../services/contract.service';
import {
  CONTRACT_STATUS_OPTIONS, FILING_STATUS_OPTIONS, LEAVE_BASE_OPTIONS, LEAVE_DIVISOR_OPTIONS, PAY_FREQUENCY_OPTIONS,
  SALARY_STRUCTURE_OPTIONS, WAGE_TYPE_OPTIONS, WAGE_UNIT,
} from '../constants/contract.options';
import type { DocumentChange } from '../types/contract.types';
import { DocumentDrop } from '../components/DocumentDrop';

type Path = FieldPath<ContractFormValues>;
const named = (list?: { id: number; name: string }[]) => (list ?? []).map((o) => ({ value: String(o.id), label: o.name }));

const HELP = {
  contract: 'A name to identify this contract, e.g. "Daniel Nguyen — Standard".',
  wage: 'Basic pay. Allowances are added on top of it to reach gross.',
  hourly: 'Pay for one hour. Used when Wage Type is Hourly, multiplied by the hours actually worked. Leave empty to use Basic Salary as the hourly rate instead.',
  ctc: 'The total monthly cost to company. Only used by a CTC Down salary structure, which divides it into components. Leave empty to divide up the wage above instead.',
  lop: 'Deduct loss-of-pay (unpaid leave) from the basic pay.',
  daily: 'Work out the amount for one leave day from the pay below. Turn off to use a fixed amount instead.',
  pretax: 'Deduct loss of pay before tax is calculated.',
  base: 'The pay the daily leave amount is calculated from.',
  divisor: 'The number of days the pay is divided by to get one day’s amount.',
  fixed: 'Fixed amount deducted for one day of leave.',
};

/** /payroll/create-contract?employee=:id and /payroll/update-contract/:id — Horilla payroll contract form. */
export default function ContractFormPage() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const contractId = id ? Number(id) : undefined;
  const navigate = useNavigate();
  useDocumentTitle(contractId ? 'Update Contract' : 'Create Contract');
  const { data: lookups } = useEmployeeLookups();
  const detail = useContract(contractId);
  const { create, update, document } = useContractMutations();
  const [doc, setDoc] = useState<DocumentChange>(null);
  const [formError, setFormError] = useState('');

  const defaults = useMemo(() => {
    if (detail.data) return toContractFormValues(detail.data);
    return { ...emptyContractForm(), employee_id: search.get('employee') ?? '' };
  }, [detail.data, search]);
  const form = useForm<ContractFormValues>({ resolver: zodResolver(contractFormSchema), defaultValues: defaults, mode: 'onTouched' });
  const { register, control, handleSubmit, setError, setValue, watch, reset, formState: { errors } } = form;
  useEffect(() => { reset(defaults); }, [defaults, reset]);

  const dept = watch('department_id');
  const pos = watch('job_position_id');
  const calcDaily = watch('calculate_daily_leave_amount');
  const wageType = watch('wage_type');
  const options = useMemo(() => ({
    employees: named(lookups?.managers),
    departments: named(lookups?.departments),
    positions: named((lookups?.jobPositions ?? []).filter((p) => !dept || String(p.department_id) === dept)),
    roles: named((lookups?.jobRoles ?? []).filter((r) => !pos || String(r.job_position_id) === pos)),
    shifts: named(lookups?.shifts),
    workTypes: named(lookups?.workTypes),
  }), [lookups, dept, pos]);

  if (contractId && detail.isPending) return <PageLoader inline />;
  if (contractId && detail.isError) return <p className="p-10 text-center text-destructive">{(detail.error as Error).message}</p>;

  const saving = create.isPending || update.isPending || document.isPending;
  const onSubmit = handleSubmit(async (values) => {
    setFormError('');
    try {
      const saved = contractId ? await update.mutateAsync({ id: contractId, values }) : await create.mutateAsync(values);
      if (doc) {
        try { await document.mutateAsync({ id: saved.id, change: doc }); setDoc(null); }
        catch (e) { toast.error(`Contract saved, but the document was not: ${(e as Error).message}`); }
      }
      toast.success(contractId ? 'Contract updated successfully.' : 'Contract created successfully.');
      if (!contractId) navigate(paths.payroll.updateContract(saved.id), { replace: true });
    } catch (err) {
      const fieldErrors = err instanceof ApiError ? Object.entries(err.errors) : [];
      for (const [path, message] of fieldErrors) setError(path as Path, { message });
      setFormError((err as Error).message);
    }
  }, () => setFormError('Please correct the highlighted fields'));

  const err = (name: Path) => errors[name]?.message;
  const label = (htmlFor: string, text: ReactNode, opts: { required?: boolean; help?: string } = {}) => (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1 text-[13px] font-medium text-text-body">
      {text}{opts.required && <span className="text-primary">*</span>}
      {opts.help && <span title={opts.help} aria-label={opts.help} className="text-muted-foreground"><Info className="size-3.5" /></span>}
    </label>
  );
  const message = (name: Path) => err(name) && <p role="alert" className="mt-1 text-xs text-destructive">{err(name)}</p>;
  const field = (name: Path, text: string, control: ReactNode, opts: { required?: boolean; help?: string; wide?: boolean } = {}) => (
    <div key={name} className={cn('min-w-0', opts.wide && 'sm:col-span-2')}>
      {label(`c-${name}`, text, opts)}{control}{message(name)}
    </div>
  );
  const select = (name: Path, text: string, opts: ComboboxOption[] | readonly ComboboxOption[], extra: { required?: boolean; help?: string; clears?: Path[] } = {}) =>
    field(name, text, (
      <Controller control={control} name={name} render={({ field: f }) => (
        <Combobox ref={f.ref} id={`c-${name}`} look="form" aria-label={text} state={err(name) ? 'invalid' : 'default'} clearable={!extra.required}
          value={(f.value as string) ?? ''} onBlur={f.onBlur} options={[...opts]} placeholder={`---Choose ${text}---`}
          onChange={(v) => { if (v !== f.value) extra.clears?.forEach((c) => setValue(c, '', { shouldDirty: true })); f.onChange(v); }} />
      )} />
    ), extra);
  const text = (name: Path, t: string, extra: { required?: boolean; help?: string; type?: string; placeholder?: string } = {}) =>
    field(name, t, <Input id={`c-${name}`} type={extra.type ?? 'text'} inputMode={extra.type === 'number' ? 'decimal' : undefined}
      min={extra.type === 'number' ? 0 : undefined} step={extra.type === 'number' ? '0.01' : undefined}
      state={err(name) ? 'invalid' : 'default'} placeholder={extra.placeholder ?? t} {...register(name)} />, extra);
  const toggle = (name: Path, t: string, help: string) => field(name, t, (
    <Controller control={control} name={name} render={({ field: f }) => (
      <Switch id={`c-${name}`} checked={Boolean(f.value)} onCheckedChange={f.onChange} />
    )} />
  ), { help });

  const name = detail.data ? `${detail.data.contract_name}` : 'New Contract';
  return (
    <form noValidate onSubmit={(e) => void onSubmit(e)} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_586px]">
      <aside className="rounded-2xl bg-card px-5 py-4 shadow-card lg:sticky lg:top-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold text-text-strong">{name}</h1>
            {detail.data && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {detail.data.employee_name}{detail.data.employee_badge_id && ` (${detail.data.employee_badge_id})`} · from {detail.data.contract_start_date}
              </p>
            )}
          </div>
          <div className="w-[160px]">
            <Controller control={control} name="contract_status" render={({ field: f }) => (
              <Combobox id="c-contract_status" look="form" aria-label="Contract status" clearable={false} value={f.value} onChange={f.onChange}
                state={err('contract_status') ? 'invalid' : 'default'} options={[...CONTRACT_STATUS_OPTIONS]} />
            )} />
          </div>
        </div>
        {message('contract_status')}
        {formError && <p role="alert" className="mt-3 rounded-md border border-destructive/30 border-l-4 border-l-destructive bg-danger-soft px-3 py-2.5 text-xs text-destructive">{formError}</p>}
      </aside>

      <section className="rounded-2xl bg-card px-5 py-5 shadow-card">
        <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          {text('contract_name', 'Contract', { required: true, help: HELP.contract })}
          {select('employee_id', 'Employee', options.employees, { required: true })}
          {text('contract_start_date', 'Contract start date', { required: true, type: 'date' })}
          {text('contract_end_date', 'Contract end date', { type: 'date' })}
          {select('wage_type', 'Wage Type', WAGE_TYPE_OPTIONS, { required: true })}
          {select('pay_frequency', 'Pay Frequency', PAY_FREQUENCY_OPTIONS, { required: true })}
          {text('wage', `Basic Salary (${WAGE_UNIT[wageType] ?? 'per month'})`, { required: true, help: HELP.wage, type: 'number', placeholder: 'Basic Salary' })}
          {text('hourly_wage', 'Hourly Wage (per hour)', { help: HELP.hourly, type: 'number', placeholder: 'Hourly Wage' })}
          {text('monthly_ctc', 'Monthly Ctc (per month)', { help: HELP.ctc, type: 'number', placeholder: 'Monthly Ctc' })}
          {select('filing_status', 'Filing Status', FILING_STATUS_OPTIONS)}
          {select('salary_structure', 'Salary Structure', SALARY_STRUCTURE_OPTIONS)}
          {select('department_id', 'Department', options.departments, { clears: ['job_position_id', 'job_role_id'] })}
          {select('job_position_id', 'Job Position', options.positions, { clears: ['job_role_id'] })}
          {select('job_role_id', 'Job Role', options.roles)}
          {select('shift_id', 'Shift', options.shifts)}
          {select('work_type_id', 'Work Type', options.workTypes)}
          <div className="min-w-0">
            {label('c-document', 'Contract Document')}
            <DocumentDrop id="c-document" current={detail.data?.contract_document ?? null} value={doc} onChange={setDoc} />
          </div>
          {toggle('deduct_leave_from_basic_pay', 'Take Loss Of Pay Off Basic Pay', HELP.lop)}
          {toggle('calculate_daily_leave_amount', 'Calculate Daily Leave Amount', HELP.daily)}
          {calcDaily
            ? select('daily_leave_amount_base', 'Daily Leave Amount From', LEAVE_BASE_OPTIONS, { required: true, help: HELP.base })
            : text('deduction_for_one_leave_amount', 'Deduction For One Leave Amount', { help: HELP.fixed, type: 'number' })}
          {toggle('loss_of_pay_is_pretax', 'Loss Of Pay Is Pre-Tax', HELP.pretax)}
          {calcDaily ? select('daily_leave_amount_divisor', 'Daily Leave Amount Divided By', LEAVE_DIVISOR_OPTIONS, { required: true, help: HELP.divisor }) : <div />}
          {field('note', 'Note', <Textarea id="c-note" rows={4} placeholder="Note" state={err('note') ? 'invalid' : 'default'} {...register('note')} />, { wide: true })}
        </div>
        <div className="mt-8 flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </section>
    </form>
  );
}
