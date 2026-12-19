import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowLeft, Eye, FileText, ListOrdered } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { usePickerEmployees, withWorkInfo } from '@/hooks/queries/employee/usePickerEmployees';
import { useEligibleEmployees, usePayslipMutations } from '@/hooks/queries/payroll/usePayslips';
import { paths } from '@/routes/paths';
import { plural } from '@/utils/plural';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmployeesField } from '@/components/common/EmployeesField';
import { FormField } from '@/components/common/form-field';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters } from '@/components/common/QuickFilters';
import { SelectionBar } from '@/components/common/SelectionBar';
import { STATE_LOOK, STATE_TONE } from '@/components/common/stateColors';
import { formatMoney } from '../../../shared/payroll.format';
import { GeneratedPayslips } from '../components/GeneratedPayslips';
import { GENERATE_COLUMNS, GENERATE_PRIMARY_COLUMN, OUTCOME } from '../constants/generate.columns';
import { finishedMonths, monthLabel } from '../utils/payslipMonth';
import type { GeneratePreviewRow } from '../types/payslip.types';

type PreviewRow = GeneratePreviewRow & { id: number };
const MONTHS = finishedMonths(12);
/** The grid scrolls inside the page (as the Employee lists do), so the headings and the buttons above it stay in view. */
const TABLE_HEIGHT = 'max(320px, calc(100dvh - 530px))';
type Who = 'all' | 'specific';
const WHO_OPTIONS = [{ value: 'all', label: 'All active employees' }, { value: 'specific', label: 'Specific employees' }];

/**
 * Payroll → Payslips → Generate (Horilla "Generate Payslips"): choose a finished month, then everyone or specific employees (only people who have a contract covering that
 * month are offered, so nothing is refused for having none), preview each one's month (days present, absent, on leave, week offs, holidays, working and paid days, overtime),
 * then generate. The result stays on this page: the payslips just made, with their totals; one opens in place. A draft that already exists is made again from today's data;
 * a confirmed or paid payslip is never touched.
 */
export default function GeneratePayslipPage() {
  const navigate = useNavigate();
  const scoped = usePickerEmployees(P.payslip.create);
  const mutations = usePayslipMutations();
  const [month, setMonth] = useState(MONTHS[0]?.value ?? '');
  const [who, setWho] = useState<Who>('all');
  const [employeeIds, setEmployeeIds] = useState<string[]>([]);
  const [rows, setRows] = useState<PreviewRow[] | null>(null);
  const [outcome, setOutcome] = useState('');
  const [error, setError] = useState('');
  const previewRows = useMemo(() => rows ?? [], [rows]);
  const selection = useRowSelection(previewRows, (row) => row.outcome !== 'skip');
  const [made, setMade] = useState<{ month: string; ids: number[]; skipped: number } | null>(null);

  const eligible = useEligibleEmployees(month);
  // What Generate makes is what is ticked: a row that is Will create or Will make again can be ticked, a Skipped one cannot (it is never made).
  const eligibleList = useMemo(() => eligible.data?.rows ?? [], [eligible.data]);
  const staleDrafts = useMemo(() => eligible.data?.drafts ?? [], [eligible.data]);
  const offered = useMemo(() => withWorkInfo(eligibleList, scoped), [eligibleList, scoped]);
  // The month changed under a chosen list: keep only the people who are still offered.
  useEffect(() => { setEmployeeIds((previous) => previous.filter((id) => eligibleList.some((person) => String(person.id) === id))); }, [eligibleList]);

  // "All" is everyone offered plus the people who already have a draft for the month, so the preview accounts for every draft in the Payslips list.
  const chosen = who === 'all' ? [...eligibleList, ...staleDrafts].map((person) => person.id) : employeeIds.map(Number);
  const ready = month !== '' && chosen.length > 0;
  const forget = () => { setRows(null); setError(''); selection.clear(); };

  const preview = () => {
    if (!ready) { setError(who === 'all' ? `No employee has a contract for ${monthLabel(month)}.` : 'Choose at least one employee.'); return; }
    setError('');
    mutations.preview.mutate({ month, employee_ids: chosen }, {
      onSuccess: (previewRows) => {
        // What can be made first (new, then made again), skipped ones after, each group by name.
        const order = { create: 0, refresh: 1, skip: 2 } as const;
        selection.clear();
        setRows(previewRows.map((row) => ({ ...row, id: row.employee_id })).sort((left, right) => order[left.outcome] - order[right.outcome] || left.employee_name.localeCompare(right.employee_name)));
        setOutcome('');
      },
      onError: (failure) => { setError(failure.message); toast.error(failure.message); },
    });
  };
  const makeable = (rows ?? []).filter((row) => row.outcome !== 'skip');
  const generate = () => mutations.generate.mutate({ month, employee_ids: selection.pickedRows.map((row) => row.employee_id) }, {
    onSuccess: (result) => {
      toast.success(`${plural(result.created + result.refreshed, 'payslip')} made for ${monthLabel(month)}: ${result.created} new, ${result.refreshed} made again.`);
      if (result.skipped.length) toast.warning(`${plural(result.skipped.length, 'employee')} skipped. ${result.skipped[0]?.employee_name}: ${result.skipped[0]?.reason}`);
      selection.clear();
      setMade({ month, ids: result.ids, skipped: (rows ?? []).length - makeable.length + result.skipped.length });
    },
    onError: (failure) => toast.error(failure.message),
  });

  const shown = (rows ?? []).filter((row) => !outcome || row.outcome === outcome);
  const counts = (rows ?? []).reduce<Record<string, number>>((total, row) => ({ ...total, [row.outcome]: (total[row.outcome] ?? 0) + 1 }), {});
  const chips = (['create', 'refresh', 'skip'] as const).map((value) => ({ key: 'outcome', value, label: `${OUTCOME[value].label} (${counts[value] ?? 0})`, dot: STATE_LOOK[OUTCOME[value].state].dot }));

  if (made) {
    return (
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-semibold text-text-strong">Generate Payslips</h1>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => { setMade(null); setRows(null); }}><ArrowLeft className="size-3.5" /> Back To Inputs</Button>
            <Button variant="outline" size="sm" onClick={() => navigate(paths.payroll.payslips())}><ListOrdered className="size-3.5" /> All Payslips</Button>
          </div>
        </div>
        <GeneratedPayslips month={made.month} ids={made.ids} skipped={made.skipped} />
      </div>
    );
  }

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate(paths.payroll.payslips())}><ArrowLeft className="size-3.5" /> Payslips</Button>
        <h1 className="text-lg font-semibold text-text-strong">Generate Payslips</h1>
      </div>

      <section aria-label="Choose month and employees" className="rounded-2xl bg-card px-5 py-5 shadow-card">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField type="select" look="detail" id="gp-month" name="month" label="Month" required clearable={false} options={MONTHS} value={month}
            onChange={(value) => { setMonth(value); forget(); }} helperText="Only finished months can be paid." />
          <FormField type="select" look="detail" id="gp-who" name="who" label="Employees" required clearable={false} options={WHO_OPTIONS} value={who}
            onChange={(value) => { setWho(value as Who); forget(); }}
            helperText={eligible.isPending ? 'Checking who has a contract for this month…' : `${plural(eligibleList.length, 'employee')} ${eligibleList.length === 1 ? 'has' : 'have'} a contract covering ${monthLabel(month)}. Employees without one are not offered.${staleDrafts.length ? ` ${plural(staleDrafts.length, 'more employee')} already ${staleDrafts.length === 1 ? 'has' : 'have'} a draft for it, listed in the preview too, with the reason if it can't be made again.` : ''}`} />
        </div>
        {who === 'specific' && (
          <div className="mt-4">
            <EmployeesField id="gp-employees" label="Choose employees" required employees={offered} value={employeeIds} onChange={(ids) => { setEmployeeIds(ids); forget(); }}
              helperText="Use Filter to pick by department, position or joining date, and tick Select all." />
          </div>
        )}
        {error && <p role="alert" className="mt-3 text-xs text-destructive">{error}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={!ready || mutations.preview.isPending} onClick={preview}><Eye className="size-3.5" /> {mutations.preview.isPending ? 'Checking…' : 'Preview'}</Button>
          <Button disabled={selection.picked.length === 0 || mutations.generate.isPending} onClick={generate}>
            <FileText className="size-3.5" /> {mutations.generate.isPending ? 'Generating…' : selection.picked.length ? `Generate ${plural(selection.picked.length, 'Payslip')}` : 'Generate'}
          </Button>
        </div>
      </section>

      {rows && (
        <ListPage<PreviewRow>
          title={`Preview: ${monthLabel(month)}`} embedded rows={shown} loading={false} primaryColumn={GENERATE_PRIMARY_COLUMN} columns={GENERATE_COLUMNS}
          rowAccent={(row) => STATE_LOOK[OUTCOME[row.outcome].state].edge} emptyTitle="No employees match this view." maxHeight={TABLE_HEIGHT}
          selection={{ selected: selection.selected, onToggle: selection.toggle, onTogglePage: selection.toggleAll, label: (row) => row.employee_name }}
          selectionBar={<SelectionBar total={selection.ids.length} selected={selection.picked.length} onSelectAll={selection.toggleAll} onClear={selection.clear} />}
          quickFilters={<QuickFilters label="Result" items={chips} values={{ outcome }} onToggle={(_key, value) => setOutcome((previous) => (previous === value ? '' : value))} />}
          summary={rows.length > 0 && makeable.length > 0 && (
            <p className="text-sm text-text-soft">
              {plural(selection.picked.length, 'payslip')} ticked of {makeable.length} that can be made as <Badge tone={STATE_TONE.pending} size="xs">Draft</Badge>, worth {formatMoney(selection.pickedRows.reduce((total, row) => total + (row.net ?? 0), 0))} net. Skipped rows are never made. Nothing is saved until you press Generate
            </p>
          )}
        />
      )}
    </div>
  );
}
