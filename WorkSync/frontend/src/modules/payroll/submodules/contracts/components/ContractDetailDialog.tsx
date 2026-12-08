import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { usePermission } from '@/hooks/auth/usePermission';
import { ArrowUpRight, ChevronLeft, ChevronRight, SquarePen, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { paths } from '@/routes/paths';
import { formatDate } from '@/utils/date';
import { useContract } from '@/hooks/queries/payroll/useContracts';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageLoader } from '@/components/common/PageLoader';
import { LEAVE_BASE_OPTIONS, LEAVE_DIVISOR_OPTIONS, PAY_FREQUENCY_OPTIONS, WAGE_TYPE_OPTIONS } from '../constants/contract.options';
import { STATUS_STYLE, formatWage } from '../constants/contract.status';
import type { ContractDetail } from '../types/contract.types';

const label = (list: readonly { value: string; label: string }[], v: string | null) => list.find((currentList) => currentList.value === v)?.label ?? v;
const yesNo = (v: boolean) => (v ? 'Yes' : 'No');

interface Props {
  id: number | null;
  /** Ids on the current page, for ‹ › navigation. */
  ids: number[];
  onNavigate: (id: number) => void;
  onClose: () => void;
  /** Omitted when the user may not edit / delete contracts. */
  onEdit?: (id: number) => void;
  onDelete?: (c: ContractDetail) => void;
}

/** Horilla contract view: employee, pay summary, Terms / Components tabs, Edit / Delete, ‹ › between contracts. */
export function ContractDetailDialog({ id, ids, onNavigate, onClose, onEdit, onDelete }: Props) {
  const { isSelf, isSuperAdmin } = usePermission();
  /** Nobody changes their own contract. */
  const ownLocked = (c: ContractDetail) => !isSuperAdmin && isSelf(c.employee_id);
  const { data: c, isPending, isError, error } = useContract(id ?? undefined);
  const [tab, setTab] = useState<'terms' | 'components'>('terms');
  const at = id ? ids.indexOf(id) : -1;
  const prev = at > 0 ? ids[at - 1] : undefined;
  const next = at >= 0 && at < ids.length - 1 ? ids[at + 1] : undefined;
  const nav = (target: number | undefined, text: string, icon: ReactNode) => (
    <button type="button" aria-label={text} disabled={target === undefined} onClick={() => target !== undefined && onNavigate(target)}
      className="grid size-7 place-items-center rounded-full bg-primary text-white hover:bg-primary-hover disabled:opacity-40">{icon}</button>
  );

  const terms: [string, ReactNode][] = c ? [
    ['Start date', formatDate(c.contract_start_date)], ['End date', formatDate(c.contract_end_date)],
    ['Wage type', label(WAGE_TYPE_OPTIONS, c.wage_type)], ['Contract wage', formatWage(c.wage)],
    ['Hourly wage', formatWage(c.hourly_wage)], ['Monthly CTC', formatWage(c.monthly_ctc)],
    ['Pay frequency', label(PAY_FREQUENCY_OPTIONS, c.pay_frequency)], ['Department', c.department],
    ['Job position', c.job_position], ['Job role', c.job_role],
    ['Shift', c.shift], ['Work type', c.work_type],
    ['Deduct leave from basic pay', yesNo(c.deduct_leave_from_basic_pay)], ['Calculate daily leave amount', yesNo(c.calculate_daily_leave_amount)],
    ...(c.calculate_daily_leave_amount
      ? [['Daily leave amount from', label(LEAVE_BASE_OPTIONS, c.daily_leave_amount_base)], ['Daily leave amount divided by', label(LEAVE_DIVISOR_OPTIONS, c.daily_leave_amount_divisor)]] as [string, ReactNode][]
      : [['Deduction for one leave', formatWage(c.deduction_for_one_leave_amount)]] as [string, ReactNode][]),
    ['Loss of pay is pre-tax', yesNo(c.loss_of_pay_is_pretax)],
    ['Document', c.contract_document ? <a href={c.contract_document} target="_blank" rel="noreferrer" className="text-primary hover:underline">View document</a> : null],
    ['Note', c.note],
  ] : [];

  return (
    <Dialog open={id !== null} onOpenChange={(o) => !o && onClose()}>
      {id !== null && (
        <DialogContent size="lg" title={c?.contract_name ?? 'Contract'}
          headerActions={<>{nav(prev, 'Previous contract', <ChevronLeft className="size-4" />)}{nav(next, 'Next contract', <ChevronRight className="size-4" />)}</>}
          footer={c && (
            <div className="flex w-full gap-2">
              {onEdit && !ownLocked(c) && <Button variant="secondary" onClick={() => onEdit(c.id)}><SquarePen className="size-3.5" /> Edit</Button>}
              {onDelete && !ownLocked(c) && <Button variant="destructive" onClick={() => onDelete(c)}><Trash2 className="size-3.5" /> Delete</Button>}
            </div>
          )}>
          {isPending ? <PageLoader inline /> : isError ? <p className="p-6 text-center text-destructive">{(error as Error).message}</p> : c && (
            <div>
              <div className="flex items-center gap-3">
                <Avatar size="md" src={c.employee_photo_url} alt={c.employee_name} />
                <div className="min-w-0">
                  <Link to={paths.employee.view(c.employee_id)} className="inline-flex items-center gap-0.5 font-semibold text-foreground hover:text-primary">
                    {c.employee_name}<ArrowUpRight className="size-3.5 text-primary" />
                  </Link>
                  <p className="text-xs text-muted-foreground">{c.employee_job_position ?? 'None'} / {c.employee_department ?? 'None'}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-border bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
                <span className={cn('rounded px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase', STATUS_STYLE[c.contract_status].badge)}>{STATUS_STYLE[c.contract_status].label}</span>
                <span>Pay <strong className="text-sm text-foreground">{c.wage.toFixed(2)}</strong> {label(WAGE_TYPE_OPTIONS, c.wage_type)?.toLowerCase()}</span>
                <span>Structure <span className="text-foreground">{c.salary_structure ?? 'None'}</span></span>
                <span>Tax <span className="text-foreground">{c.filing_status ?? 'None'}</span></span>
              </div>
              <div role="tablist" className="mt-4 flex gap-6 border-b border-border text-sm">
                {(['terms', 'components'] as const).map((value) => (
                  <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
                    className={cn('-mb-px border-b-2 px-1 pb-2 font-medium', tab === value ? 'border-primary text-primary' : 'border-transparent text-text-soft hover:text-foreground')}>
                    {value === 'terms' ? 'Terms' : <>Components <Badge size="dot" className="ml-1">0</Badge></>}
                  </button>
                ))}
              </div>
              {tab === 'terms' ? (
                <dl className="mt-3 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                  {terms.map(([key, value]) => (
                    <div key={key} className={cn('grid grid-cols-[120px_1fr] gap-2 border-b border-border py-2 text-xs', key === 'Note' && 'sm:col-span-2')}>
                      <dt className="text-muted-foreground">{key}</dt>
                      <dd className="font-medium break-words text-foreground">{value === null || value === undefined || value === '' ? '—' : value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="py-10 text-center text-xs text-muted-foreground">No allowances or deductions are linked to this contract yet.</p>
              )}
            </div>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
