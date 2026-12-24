import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, type FieldPath } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError } from '@/services/http/apiError';
import { PERMISSIONS } from '@/hooks/auth/usePermission';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { fetchContractDefaults, useContractMutations } from '@/hooks/queries/payroll/useContracts';
import { useCtcPreview, useSalaryStructureOptions } from '@/hooks/queries/payroll/useSalaryStructures';
import { Button } from '@/components/ui/button';
import { type ComboboxOption } from '@/components/ui/combobox';
import { FieldWrapper, FormField } from '@/components/common/form-field';
import { BreakupPanel } from '../../../shared/BreakupPanel';
import { contractFormSchemaFor, emptyContractForm, type ContractFormValues } from '../schemas/contract.schema';
import { toContractFormValues } from '../services/contract.service';
import {
  CONTRACT_STATUS_OPTIONS, LEAVE_BASE_OPTIONS, LEAVE_DIVISOR_OPTIONS,
  WAGE_TYPE_OPTIONS, WAGE_UNIT,
} from '../constants/contract.options';
import { coverageNote } from '../utils/contractMonths';
import { statusChangeMessage, statusChoices } from '../constants/contract.status';
import type { Contract, ContractDetail, ContractStatus, DocumentChange, EmployeeContractDefaults } from '../types/contract.types';
import { DocumentDrop } from './DocumentDrop';

type Path = FieldPath<ContractFormValues>;
const named = (list?: { id: number; name: string }[]) => (list ?? []).map((option) => ({ value: String(option.id), label: option.name }));

const HELP = {
  contract: 'A name to identify this contract, e.g. "Daniel Nguyen — Standard".',
  annual: 'The basic salary for the whole year. Monthly basic = yearly ÷ 12. The salary structure adds its allowances (fixed, or a % of basic) and takes off its deductions; gross = basic + allowances.',
  employee: 'Choosing an employee shows their joining date, department, job position and role (read-only) and starts the contract on the day they joined. The shift and work type are not on the contract: they belong to the employee (requests, rotations and the roster change them), and payroll reads the shift of each worked day.',
  joining: 'The day the employee joined (from their work information). The contract starts on this day or later: pay never starts before it.',
  start: 'The first day of the contract: the day the employee joined or any later day, not before. A month the contract covers only in part is paid for the days inside it.',
  end: 'The last day of the contract, any day. Leave it empty for a contract that renews every month until you end it. It is also what the Employee profile shows as contract end date.',
  hourly: 'Pay for one hour, more than 0. An hourly payslip pays the hours worked on confirmed attendance days at this rate (up to the shift\'s hours a day, overtime on top), plus paid leave. Unworked hours are not paid.',
  placement: 'The employee’s own work information, shown here for reference. Change it in the employee’s work information; a contract keeps the department, job position and role the employee had when it was made.',
  employerContributions: 'Count the company’s PF and gratuity (rates in Payroll → Configuration → Settings) in the CTC. It is on by default for a Full-Time employee; change it per contract. Take-home pay never changes with it.',
  structure: 'Says which allowances are added to the basic and which deductions are taken off. A Monthly contract needs a Monthly structure; an Hourly one may use an Hourly structure.',
  lop: 'Take unpaid leave and absent days off the pay on the payslip.',
  daily: 'Work out the amount for one leave day from the pay below. Turn off to use a fixed amount instead.',
  base: 'The pay the daily leave amount is calculated from.',
  divisor: 'The number of days the pay is divided by to get one day’s amount.',
  fixed: 'Fixed amount deducted for one day of leave.',
};

interface Props {
  /** Edit: the loaded contract. Create: undefined. */
  detail?: ContractDetail;
  /** Create: pre-selected employee id. */
  defaultEmployeeId?: string;
  /** 'page': status card on the left (Horilla update page); 'dialog': status at the top right (Horilla modal). */
  variant: 'page' | 'dialog';
  onSaved: (saved: Contract, created: boolean) => void;
  /** Asks the person before a changed status is saved (editing only); resolves true to go on. Without it the change is saved as is. */
  confirmStatusChange?: (message: string, to: string) => Promise<boolean>;
}

/** The Horilla contract form (all fields, document, toggles); used by the contract page and the Create / Edit dialog. */
export function ContractForm({ detail, defaultEmployeeId = '', variant, onSaved, confirmStatusChange }: Props) {
  const contractId = detail?.id;
  // Only the people whose contract the viewer may make: never their own, and in HR only people below them (the server checks it again).
  const { data: lookups } = useScopedLookups(detail ? PERMISSIONS.contract.edit : PERMISSIONS.contract.create);
  const { create, update, document } = useContractMutations();
  const structureChoices = useSalaryStructureOptions();
  const [doc, setDoc] = useState<DocumentChange>(null);
  const [formError, setFormError] = useState('');

  const defaults = useMemo(() => {
    if (detail) return toContractFormValues(detail);
    return { ...emptyContractForm(), employee_id: defaultEmployeeId };
  }, [detail, defaultEmployeeId]);
  // The employee's joining date: shown under the employee, and the earliest day the contract can start. The resolver reads it from a ref so it follows the chosen employee.
  const [joining, setJoining] = useState<string | null>(detail?.employee_joining_date ?? null);
  const joiningRef = useRef<string | null>(joining);
  useEffect(() => { joiningRef.current = joining; }, [joining]);
  const form = useDraftForm<ContractFormValues>({
    resolver: (values, context, options) => zodResolver(contractFormSchemaFor(joiningRef.current))(values, context, options), defaultValues: defaults, mode: 'onTouched',
  }, { key: detail ? null : `contract:${defaultEmployeeId || 'any'}` });
  const { control, handleSubmit, setError, setValue, watch, reset, applyDraft, clearDraft, formState: { errors } } = form;
  useEffect(() => { reset(detail ? defaults : applyDraft(defaults)); }, [defaults, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  const wageType = watch('wage_type');
  // The department, job position and role are the employee's: shown read-only from their work information, never typed on the contract.
  const [workInfo, setWorkInfo] = useState<Pick<EmployeeContractDefaults, 'department' | 'job_position' | 'job_role'> | null>(null);
  const calcDaily = watch('calculate_daily_leave_amount');
  const deductLop = watch('deduct_leave_from_basic_pay');
  const pickEmployee = async (id: string, label: string) => {
    if (contractId || !id) return;
    try {
      const info = await fetchContractDefaults(Number(id));
      const set = (name: Path, value: string | number | null) => setValue(name, value === null ? '' : String(value), { shouldDirty: true });
      setWorkInfo({ department: info.department, job_position: info.job_position, job_role: info.job_role });
      setValue('employer_contributions', info.is_full_time, { shouldDirty: true });
      setJoining(info.date_joining);
      if (info.date_joining) set('contract_start_date', info.date_joining);
      if (!form.getValues('contract_name')) set('contract_name', `${label} — ${(info.date_joining ?? form.getValues('contract_start_date')).slice(0, 4)}`);
    } catch (error) { toast.error((error as Error).message); }
  };
  // Opened from an employee's profile the employee is already chosen: their joining date and work information are shown the same way.
  useEffect(() => {
    if (contractId || !defaultEmployeeId) return;
    void fetchContractDefaults(Number(defaultEmployeeId)).then((info) => {
      setWorkInfo({ department: info.department, job_position: info.job_position, job_role: info.job_role });
      setJoining(info.date_joining);
      if (info.date_joining && form.getValues('contract_start_date') < info.date_joining) setValue('contract_start_date', info.date_joining, { shouldDirty: true });
    }).catch((error: Error) => toast.error(error.message));
  }, [contractId, defaultEmployeeId]); // eslint-disable-line react-hooks/exhaustive-deps

  const hourly = wageType === 'hourly';
  const statusValue = watch('contract_status');
  const startDate = watch('contract_start_date');
  const endDate = watch('contract_end_date');
  const annualBasic = watch('annual_basic');
  const structureId = watch('salary_structure_id');
  const employerContributions = watch('employer_contributions');
  const previewBody = useMemo(() => (!hourly && Number(annualBasic) > 0 && structureId
    ? { annual_basic: Number(annualBasic), structure_id: Number(structureId), employer_contributions: employerContributions, start_date: startDate || null, end_date: endDate || null } : null),
  [hourly, annualBasic, structureId, employerContributions, startDate, endDate]);
  const preview = useCtcPreview(previewBody);
  const options = useMemo(() => ({
    // The contract's own employee stays listed when the list no longer has them (archived).
    employees: [
      ...named(lookups?.employees),
      ...(detail && !lookups?.employees.some((employee) => employee.id === detail.employee_id) ? [{ value: String(detail.employee_id), label: detail.employee_name }] : []),
    ],
    // Active structures; the one this contract already has stays offered even if it was made inactive since.
    structures: [
      ...(structureChoices.data ?? []).filter((structure) => structure.pay_type === wageType && (structure.is_active || structure.id === detail?.salary_structure_id))
        .map((structure) => ({ value: String(structure.id), label: structure.is_active ? structure.name : `${structure.name} (inactive)` })),
    ],
  }), [lookups, structureChoices.data, detail, wageType]);

  const placement = detail ? { department: detail.department, job_position: detail.job_position, job_role: detail.job_role } : (workInfo ?? { department: null, job_position: null, job_role: null });
  const placementFields: [string, string | null][] = [['Department', placement.department], ['Job Position', placement.job_position], ['Job Role', placement.job_role]];
  const saving = create.isPending || update.isPending || document.isPending;
  const onSubmit = handleSubmit(async (values) => {
    setFormError('');
    if (detail && values.contract_status !== detail.contract_status && confirmStatusChange
      && !(await confirmStatusChange(statusChangeMessage(detail.contract_name, values.contract_status as ContractStatus), values.contract_status))) return;
    try {
      const saved = contractId ? await update.mutateAsync({ id: contractId, values }) : await create.mutateAsync(values);
      if (doc) {
        try { await document.mutateAsync({ id: saved.id, change: doc }); setDoc(null); }
        catch (error) { toast.error(`Contract saved, but the document was not: ${(error as Error).message}`); }
      }
      toast.success(contractId ? 'Contract updated successfully.' : 'Contract created successfully.');
      if (!contractId) clearDraft();
      onSaved(saved, !contractId);
    } catch (err) {
      const fieldErrors = err instanceof ApiError ? Object.entries(err.errors) : [];
      for (const [path, message] of fieldErrors) setError(path as Path, { message });
      setFormError((err as Error).message);
    }
  }, () => setFormError('Please correct the highlighted fields'));

  const err = (name: Path) => errors[name]?.message;
  const message = (name: Path) => err(name) && <p role="alert" className="mt-1 text-xs text-destructive">{err(name)}</p>;
  const select = (name: Path, text: string, opts: ComboboxOption[] | readonly ComboboxOption[], extra: { required?: boolean; help?: string; clears?: Path[]; after?: (value: string) => void } = {}) => (
    <Controller key={name} control={control} name={name} render={({ field: field }) => (
      <FormField type="select" look="detail" id={`c-${name}`} name={name} label={text} required={extra.required} help={extra.help}
        clearable={!extra.required} options={opts} placeholder={`---Choose ${text}---`} error={err(name)}
        value={(field.value as string) ?? ''} onBlur={field.onBlur} inputRef={field.ref}
        onChange={(value) => { if (value !== field.value) extra.clears?.forEach((clear) => setValue(clear, '', { shouldDirty: true })); field.onChange(value); if (value !== field.value) extra.after?.(value); }} />
    )} />
  );
  const text = (name: Path, currentText: string, extra: { required?: boolean; help?: string; type?: 'text' | 'date' | 'number'; placeholder?: string } = {}) => {
    const num = extra.type === 'number';
    return (
      <Controller key={name} control={control} name={name} render={({ field: field }) => (
        <FormField type={extra.type ?? 'text'} look="detail" id={`c-${name}`} name={name} label={currentText} required={extra.required} help={extra.help}
          inputMode={num ? 'decimal' : undefined} min={num ? 0 : undefined} step={num ? '0.01' : undefined}
          placeholder={extra.placeholder ?? currentText} error={err(name)} value={(field.value as string) ?? ''}
          onChange={(value: string) => field.onChange(value)} onBlur={field.onBlur} inputRef={field.ref} />
      )} />
    );
  };
  const toggle = (name: Path, currentText: string, help: string) => (
    <Controller key={name} control={control} name={name} render={({ field: field }) => (
      <FormField type="switch" look="detail" id={`c-${name}`} name={name} label={currentText} help={help} error={err(name)}
        value={Boolean(field.value)} onChange={(value) => field.onChange(value)} />
    )} />
  );

  const status = (
    <Controller control={control} name="contract_status" render={({ field: field }) => (
      <FormField type="select" id="c-contract_status" name="contract_status" aria-label="Contract status" className="w-[160px]" clearable={false}
        options={detail ? CONTRACT_STATUS_OPTIONS.filter((option) => statusChoices(detail.contract_status).includes(option.value)) : CONTRACT_STATUS_OPTIONS} value={field.value} onChange={(value) => field.onChange(value)} onBlur={field.onBlur} inputRef={field.ref}
        error={err('contract_status')} showError={false} />
    )} />
  );
  const banner = formError && <p role="alert" className="mt-3 rounded-md border border-destructive/30 border-l-4 border-l-destructive bg-danger-soft px-3 py-2.5 text-xs text-destructive">{formError}</p>;
  const dialog = variant === 'dialog';
  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className={dialog ? '' : 'grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_586px]'}>
      {dialog ? (
        <div className="mb-4">
          <div className="flex justify-end">{status}</div>
          <div className="flex justify-end">{message('contract_status')}</div>
          {banner}
        </div>
      ) : (
        <aside className="rounded-2xl bg-card px-5 py-4 shadow-card lg:sticky lg:top-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold text-text-strong">{detail ? detail.contract_name : 'New Contract'}</h1>
              {detail && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {detail.employee_name}{detail.employee_badge_id && ` (${detail.employee_badge_id})`} · from {detail.contract_start_date}
                </p>
              )}
            </div>
            {status}
          </div>
          {message('contract_status')}
          {banner}
        </aside>
      )}

      <section className={dialog ? 'rounded-lg border border-border px-4 py-4' : 'rounded-2xl bg-card px-5 py-5 shadow-card'}>
        <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          {text('contract_name', 'Contract', { required: true, help: HELP.contract })}
          {select('employee_id', 'Employee', options.employees, { required: true, help: HELP.employee, after: (value) => void pickEmployee(value, (options.employees.find((option) => option.value === value)?.label ?? '').replace(/\s*\([^)]*\)\s*$/, '')) })}
          <FieldWrapper look="detail" id="c-joining-date" label="Joining Date" help={HELP.joining}>
            <output aria-label="Joining Date" className={`flex h-9 items-center rounded-md border border-input bg-muted px-3 text-xs ${joining ? 'text-primary' : 'text-muted-foreground'}`}>{joining || '-'}</output>
          </FieldWrapper>
          {text('contract_start_date', 'Contract start date', { required: true, type: 'date', help: HELP.start })}
          {text('contract_end_date', 'Contract end date', { type: 'date', required: statusValue === 'expired' || statusValue === 'terminated', help: HELP.end })}
          {coverageNote(startDate, endDate) && <p role="note" className="text-xs text-text-soft sm:col-span-2">{coverageNote(startDate, endDate)}</p>}
          {select('wage_type', 'Wage Type', WAGE_TYPE_OPTIONS, { required: true, clears: ['salary_structure_id'] })}
          {hourly
            ? text('hourly_wage', `Hourly Wage (${WAGE_UNIT.hourly})`, { required: true, help: HELP.hourly, type: 'number', placeholder: 'Hourly Wage' })
            : text('annual_basic', `Annual Basic Salary (${WAGE_UNIT.monthly})`, { required: true, help: HELP.annual, type: 'number', placeholder: 'Annual Basic Salary' })}
          {select('salary_structure_id', 'Salary Structure', options.structures, { required: !hourly, help: HELP.structure })}
          {!hourly && (
            <FormField type="checkbox" look="detail" id="c-employer_contributions" name="employer_contributions" label="Employer contributions (PF and gratuity) in CTC" help={HELP.employerContributions} className="sm:col-span-2"
              value={employerContributions} onChange={(value) => setValue('employer_contributions', !!value, { shouldDirty: true })} />
          )}
          {!hourly && <BreakupPanel className="sm:col-span-2" breakup={previewBody ? preview.data : undefined} loading={preview.isFetching} />}
          {placementFields.map(([label, value]) => (
            <FieldWrapper key={label} look="detail" id={`c-${label}`} label={label} help={label === 'Department' ? HELP.placement : undefined}>
              <output aria-label={label} className={`flex h-9 items-center rounded-md border border-input bg-muted px-3 text-xs ${value ? 'text-primary' : 'text-muted-foreground'}`}>{value || '-'}</output>
            </FieldWrapper>
          ))}
          <FieldWrapper look="detail" id="c-document" label="Contract Document">
            <DocumentDrop id="c-document" current={detail?.contract_document ?? null} value={doc} onChange={setDoc} />
          </FieldWrapper>
          {!hourly && toggle('deduct_leave_from_basic_pay', 'Take Loss Of Pay Off Basic Pay', HELP.lop)}
          {!hourly && deductLop && toggle('calculate_daily_leave_amount', 'Calculate Daily Leave Amount', HELP.daily)}
          {!hourly && deductLop && calcDaily && select('daily_leave_amount_base', 'Daily Leave Amount From', LEAVE_BASE_OPTIONS, { required: true, help: HELP.base })}
          {!hourly && deductLop && calcDaily && select('daily_leave_amount_divisor', 'Daily Leave Amount Divided By', LEAVE_DIVISOR_OPTIONS, { required: true, help: HELP.divisor })}
          {!hourly && deductLop && !calcDaily && text('deduction_for_one_leave_amount', 'Deduction For One Leave Amount', { required: true, help: HELP.fixed, type: 'number' })}
          <Controller control={control} name="note" render={({ field: field }) => (
            <FormField type="textarea" look="detail" id="c-note" name="note" label="Note" rows={4} placeholder="Note" className="sm:col-span-2"
              error={err('note')} value={field.value ?? ''} onChange={(value) => field.onChange(value)} onBlur={field.onBlur} inputRef={field.ref} />
          )} />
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
