import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowLeft, Eye, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { usePayslipMutations } from '@/hooks/queries/payroll/usePayslips';
import { paths } from '@/routes/paths';
import { plural } from '@/utils/plural';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmployeesField } from '@/components/common/EmployeesField';
import { FormField } from '@/components/common/form-field';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters } from '@/components/common/QuickFilters';
import { STATE_LOOK, STATE_TONE } from '@/components/common/stateColors';
import { formatMoney } from '../../../shared/payroll.format';
import { GENERATE_COLUMNS, GENERATE_PRIMARY_COLUMN, OUTCOME } from '../constants/generate.columns';
import { finishedMonths, monthLabel } from '../utils/payslipMonth';
import type { GeneratePreviewRow } from '../types/payslip.types';

type PreviewRow = GeneratePreviewRow & { id: number };
const MONTHS = finishedMonths(12);

/**
 * Payroll → Payslips → Generate (Horilla "Generate Payslips"): choose a finished month and the employees, preview what will be made (new, made again, or skipped with the reason),
 * then generate. A payslip that is still a draft is made again from today's data; a confirmed or paid one is never touched.
 */
export default function GeneratePayslipPage() {
  const navigate = useNavigate();
  const employees = usePickerEmployees(P.payslip.create);
  const mutations = usePayslipMutations();
  const [month, setMonth] = useState(MONTHS[0]?.value ?? '');
  const [employeeIds, setEmployeeIds] = useState<string[]>([]);
  const [rows, setRows] = useState<PreviewRow[] | null>(null);
  const [outcome, setOutcome] = useState('');
  const [error, setError] = useState('');

  const ready = month !== '' && employeeIds.length > 0;
  const body = useMemo(() => ({ month, employee_ids: employeeIds.map(Number) }), [month, employeeIds]);
  const forget = () => { setRows(null); setError(''); };

  const preview = () => {
    if (!ready) { setError(month ? 'Choose at least one employee.' : 'Choose the month.'); return; }
    setError('');
    mutations.preview.mutate(body, {
      onSuccess: (previewRows) => { setRows(previewRows.map((row) => ({ ...row, id: row.employee_id }))); setOutcome(''); },
      onError: (failure) => { setError(failure.message); toast.error(failure.message); },
    });
  };
  const makeable = (rows ?? []).filter((row) => row.outcome !== 'skip');
  const generate = () => mutations.generate.mutate({ month, employee_ids: makeable.map((row) => row.employee_id) }, {
    onSuccess: (result) => {
      toast.success(`${plural(result.created + result.refreshed, 'payslip')} made for ${monthLabel(month)}: ${result.created} new, ${result.refreshed} made again.`);
      if (result.skipped.length) toast.warning(`${plural(result.skipped.length, 'employee')} skipped. ${result.skipped[0]?.employee_name}: ${result.skipped[0]?.reason}`);
      navigate(paths.payroll.payslips());
    },
    onError: (failure) => toast.error(failure.message),
  });

  const shown = (rows ?? []).filter((row) => !outcome || row.outcome === outcome);
  const counts = (rows ?? []).reduce<Record<string, number>>((total, row) => ({ ...total, [row.outcome]: (total[row.outcome] ?? 0) + 1 }), {});
  const chips = (['create', 'refresh', 'skip'] as const).map((value) => ({ key: 'outcome', value, label: `${OUTCOME[value].label} (${counts[value] ?? 0})`, dot: STATE_LOOK[OUTCOME[value].state].dot }));

  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate(paths.payroll.payslips())}><ArrowLeft className="size-3.5" /> Payslips</Button>
        <h1 className="text-lg font-semibold text-text-strong">Generate Payslips</h1>
      </div>

      <section aria-label="Choose month and employees" className="rounded-2xl bg-card px-5 py-5 shadow-card">
        <div className="grid gap-4 sm:grid-cols-[260px_minmax(0,1fr)]">
          <FormField type="select" look="detail" id="gp-month" name="month" label="Month" required clearable={false} options={MONTHS} value={month} onChange={(value) => { setMonth(value); forget(); }}
            helperText="Only finished months can be paid." />
          <EmployeesField id="gp-employees" label="Employees" required employees={employees} value={employeeIds} onChange={(ids) => { setEmployeeIds(ids); forget(); }}
            helperText="Use Filter to pick by department, position or joining date, and tick Select all." />
        </div>
        {error && <p role="alert" className="mt-3 text-xs text-destructive">{error}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={!ready || mutations.preview.isPending} onClick={preview}><Eye className="size-3.5" /> {mutations.preview.isPending ? 'Checking…' : 'Preview'}</Button>
          <Button disabled={makeable.length === 0 || mutations.generate.isPending} onClick={generate}>
            <FileText className="size-3.5" /> {mutations.generate.isPending ? 'Generating…' : makeable.length ? `Generate ${plural(makeable.length, 'Payslip')}` : 'Generate'}
          </Button>
        </div>
      </section>

      {rows && (
        <ListPage<PreviewRow>
          title={`Preview: ${monthLabel(month)}`} embedded rows={shown} loading={false} primaryColumn={GENERATE_PRIMARY_COLUMN} columns={GENERATE_COLUMNS}
          rowAccent={(row) => STATE_LOOK[OUTCOME[row.outcome].state].edge} emptyTitle="No employees match this view."
          quickFilters={<QuickFilters label="Result" items={chips} values={{ outcome }} onToggle={(_key, value) => setOutcome((previous) => (previous === value ? '' : value))} />}
          summary={rows.length > 0 && makeable.length > 0 && (
            <p className="text-sm text-text-soft">
              {plural(makeable.length, 'payslip')} will be made as <Badge tone={STATE_TONE.pending} size="xs">Draft</Badge>, worth {formatMoney(makeable.reduce((total, row) => total + (row.net ?? 0), 0))} net in total. Nothing is saved until you press Generate.
            </p>
          )}
        />
      )}
    </div>
  );
}
