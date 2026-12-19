import { useMemo, useState } from 'react';
import { Banknote, CalendarDays, FileText, ListChecks, TriangleAlert, User } from 'lucide-react';
import { toast } from 'sonner';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { usePayslip, usePayslips } from '@/hooks/queries/payroll/usePayslips';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { Badge } from '@/components/ui/badge';
import { ListPage } from '@/components/common/ListPage';
import { PageLoader } from '@/components/common/PageLoader';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { StatCard } from '@/components/common/dashboard/StatCard';
import { formatDate } from '@/utils/date';
import { formatMoney } from '../../../shared/payroll.format';
import { PAYSLIP_COLUMNS, PAYSLIP_PRIMARY_COLUMN } from '../constants/payslip.columns';
import { PAYSLIP_STATUS } from '../constants/payslip.status';
import { payslipService } from '../services/payslip.service';
import { monthLabel } from '../utils/payslipMonth';
import type { Payslip } from '../types/payslip.types';
import { PayslipDocument } from './PayslipDocument';

/** What the result list shows of each payslip: its period, pay and status (the day-by-day details were in the preview). */
const COLUMNS = PAYSLIP_COLUMNS.filter((column) => ['period', 'gross', 'loss_of_pay', 'deductions', 'net', 'status'].includes(column.key));

interface Props {
  month: string;
  /** The payslips this run made or made again. */
  ids: number[];
  /** Employees the run could not make a payslip for. */
  skipped: number;
}

/** One payslip, opened over the result list: the same statement as the payslip page, so nobody is taken away from the list they just made. */
function PayslipWindow({ ids, current, onNavigate, onClose }: { ids: number[]; current: number; onNavigate: (id: number) => void; onClose: () => void }) {
  const { data: payslip, isPending, isError, error } = usePayslip(current);
  return (
    <RecordDetailDialog title="Payslip" size="xl" onClose={onClose} nav={{ ids, current, onNavigate }}
      actions={[payslip?.can.download && { label: 'Download PDF', variant: 'outline', onClick: () => void payslipService.downloadPdf(payslip.id).catch((failure: Error) => toast.error(failure.message)) }]}>
      {isPending ? <PageLoader inline /> : isError || !payslip ? <p role="alert" className="py-6 text-center text-sm text-destructive">{(error as Error | null)?.message ?? 'This payslip could not be opened.'}</p> : <PayslipDocument payslip={payslip} />}
    </RecordDetailDialog>
  );
}

/**
 * The result of a Generate run (Horilla's payslip batch): the month, who ran it, the totals, and the payslips just made. Clicking one opens it right here;
 * the person goes to the full Payslips list only when they choose to.
 */
export function GeneratedPayslips({ month, ids, skipped }: Props) {
  const user = useCurrentUser().data?.user;
  useLiveRefresh(LIVE_TOPICS.payroll, queryKeys.payroll.all, true);
  const { data, isPending } = usePayslips({ ids: ids.join(','), per_page: 100, sort: 'employee', order: 'asc' }, ids.length > 0);
  const [openId, setOpenId] = useState<number | null>(null);
  const rows = useMemo(() => (data?.data ?? []).filter((row) => ids.includes(row.id)), [data, ids]);
  const total = (field: 'gross' | 'deductions' | 'net') => rows.reduce((sum, row) => sum + row[field], 0);
  const statuses = [...new Set(rows.map((row) => row.status))];
  const first = rows[0];
  const lowNet = rows.filter((row) => row.net <= 0).length;

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold text-text-strong">{monthLabel(month)}</h2>
        {statuses.length === 1 && statuses[0] ? <Badge tone={PAYSLIP_STATUS[statuses[0]].tone} size="xs">{PAYSLIP_STATUS[statuses[0]].label}</Badge> : statuses.length > 1 && <Badge tone="neutral" size="xs">Mixed</Badge>}
        {first && <Badge tone="neutral" outlined><CalendarDays className="size-3.5" /> Period {formatDate(first.period_start)} – {formatDate(first.period_end)}</Badge>}
        {user && <Badge tone="neutral" outlined><User className="size-3.5" /> Run by {user.username}</Badge>}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Payslips" value={rows.length} hint="employees" icon={FileText} tone="blue" />
        <StatCard label="Gross" value={formatMoney(total('gross'))} icon={Banknote} tone="green" />
        <StatCard label="Deductions" value={formatMoney(total('deductions'))} icon={ListChecks} tone="amber" />
        <StatCard label="Net" value={formatMoney(total('net'))} icon={Banknote} tone="purple" />
        <StatCard label="Needs a look" value={lowNet} hint="net pay zero or below" icon={TriangleAlert} tone={lowNet ? 'amber' : 'green'} />
        <StatCard label="Skipped" value={skipped} hint={skipped ? 'already made or not payable' : 'none'} icon={TriangleAlert} tone={skipped ? 'red' : 'green'} />
      </div>
      <ListPage<Payslip>
        title={`Payslips made for ${monthLabel(month)}`} embedded rows={rows} loading={isPending} primaryColumn={PAYSLIP_PRIMARY_COLUMN} columns={COLUMNS}
        onRowClick={(row) => setOpenId(row.id)} emptyTitle="No payslips were made in this run." maxHeight="max(320px, calc(100dvh - 520px))" />
      {openId !== null && <PayslipWindow ids={rows.map((row) => row.id)} current={openId} onNavigate={setOpenId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
