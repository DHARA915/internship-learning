import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { usePermission } from '@/hooks/auth/usePermission';
import { ArrowUpRight, SquarePen, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { paths } from '@/routes/paths';
import { formatDate } from '@/utils/date';
import { useContract } from '@/hooks/queries/payroll/useContracts';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RecordDetailDialog, type DetailAction } from '@/components/common/RecordDetailDialog';
import { PageLoader } from '@/components/common/PageLoader';
import { LEAVE_BASE_OPTIONS, LEAVE_DIVISOR_OPTIONS, PAY_FREQUENCY_OPTIONS, WAGE_TYPE_OPTIONS } from '../constants/contract.options';
import { STATUS_STYLE, formatWage } from '../constants/contract.status';
import type { ContractDetail } from '../types/contract.types';

const label = (list: readonly { value: string; label: string }[], value: string | null) => list.find((currentList) => currentList.value === value)?.label ?? value;
const yesNo = (enabled: boolean) => (enabled ? 'Yes' : 'No');

interface Props {
  id: number | null;
  /** Ids on the current page, for ‹ › navigation. */
  ids: number[];
  onNavigate: (id: number) => void;
  onClose: () => void;
  /** Omitted when the user may not edit / delete contracts. */
  onEdit?: (id: number) => void;
  onDelete?: (contractDetail: ContractDetail) => void;
}

/** Horilla contract view: employee, pay summary, Terms / Components tabs, Edit / Delete, ‹ › between contracts. */
export function ContractDetailDialog({ id, ids, onNavigate, onClose, onEdit, onDelete }: Props) {
  const { isSelf, isSuperAdmin } = usePermission();
  /** Nobody changes their own contract. */
  const ownLocked = (contractDetail: ContractDetail) => !isSuperAdmin && isSelf(contractDetail.employee_id);
  const { data: data, isPending, isError, error } = useContract(id ?? undefined);
  const [tab, setTab] = useState<'terms' | 'components'>('terms');
  const terms: [string, ReactNode][] = data ? [
    ['Start date', formatDate(data.contract_start_date)], ['End date', formatDate(data.contract_end_date)],
    ['Wage type', label(WAGE_TYPE_OPTIONS, data.wage_type)], ['Contract wage', formatWage(data.wage)],
    ['Hourly wage', formatWage(data.hourly_wage)], ['Monthly CTC', formatWage(data.monthly_ctc)],
    ['Pay frequency', label(PAY_FREQUENCY_OPTIONS, data.pay_frequency)], ['Department', data.department],
    ['Job position', data.job_position], ['Job role', data.job_role],
    ['Shift', data.shift], ['Work type', data.work_type],
    ['Deduct leave from basic pay', yesNo(data.deduct_leave_from_basic_pay)], ['Calculate daily leave amount', yesNo(data.calculate_daily_leave_amount)],
    ...(data.calculate_daily_leave_amount
      ? [['Daily leave amount from', label(LEAVE_BASE_OPTIONS, data.daily_leave_amount_base)], ['Daily leave amount divided by', label(LEAVE_DIVISOR_OPTIONS, data.daily_leave_amount_divisor)]] as [string, ReactNode][]
      : [['Deduction for one leave', formatWage(data.deduction_for_one_leave_amount)]] as [string, ReactNode][]),
    ['Loss of pay is pre-tax', yesNo(data.loss_of_pay_is_pretax)],
    ['Document', data.contract_document ? <a href={data.contract_document} target="_blank" rel="noreferrer" className="text-primary hover:underline">View document</a> : null],
    ['Note', data.note],
  ] : [];

  const actions: (DetailAction | false)[] | undefined = data ? (ownLocked(data) ? [] : [
    !!onEdit && { label: 'Edit', icon: <SquarePen className="size-3.5" />, variant: 'secondary', onClick: () => onEdit(data.id) },
    !!onDelete && { label: 'Delete', icon: <Trash2 className="size-3.5" />, variant: 'destructive', onClick: () => onDelete(data) },
  ]) : undefined;
  if (id === null) return null;
  return (
    <RecordDetailDialog title={data?.contract_name ?? 'Contract'} size="lg" layout="table" actionsLayout="rowAuto" onClose={onClose} nav={{ ids, current: id, onNavigate }} actions={actions}
      heading={data && {
        avatar: { src: data.employee_photo_url, name: data.employee_name, size: 'md', initials: false },
        title: (
          <Link to={paths.employee.view(data.employee_id)} className="inline-flex items-center gap-0.5 font-semibold text-foreground hover:text-primary">
            {data.employee_name}<ArrowUpRight className="size-3.5 text-primary" />
          </Link>
        ),
        subtitle: `${data.employee_job_position ?? 'None'} / ${data.employee_department ?? 'None'}`,
      }}
      intro={data && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-border bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
            <Badge tone={STATUS_STYLE[data.contract_status].tone} size="xs" className="font-bold tracking-wide uppercase">{STATUS_STYLE[data.contract_status].label}</Badge>
            <span>Pay <strong className="text-sm text-foreground">{data.wage.toFixed(2)}</strong> {label(WAGE_TYPE_OPTIONS, data.wage_type)?.toLowerCase()}</span>
            <span>Structure <span className="text-foreground">{data.salary_structure ?? 'None'}</span></span>
            <span>Tax <span className="text-foreground">{data.filing_status ?? 'None'}</span></span>
          </div>
          <div role="tablist" className="mt-4 flex gap-6 border-b border-border text-sm">
            {(['terms', 'components'] as const).map((value) => (
              <Button variant="bare" key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
                className={cn('-mb-px border-b-2 px-1 pb-2 font-medium', tab === value ? 'border-primary text-primary' : 'border-transparent text-text-soft hover:text-foreground')}>
                {value === 'terms' ? 'Terms' : <>Components <Badge size="dot" className="ml-1">0</Badge></>}
              </Button>
            ))}
          </div>
        </>
      )}
      facts={data && tab === 'terms' ? terms.map(([key, value]) => ({ label: key, value, wide: key === 'Note' })) : undefined}>
      {isPending ? <PageLoader inline /> : isError ? <p className="p-6 text-center text-destructive">{(error as Error).message}</p>
        : data && tab === 'components' && <p className="py-10 text-center text-xs text-muted-foreground">No allowances or deductions are linked to this contract yet.</p>}
    </RecordDetailDialog>
  );
}
