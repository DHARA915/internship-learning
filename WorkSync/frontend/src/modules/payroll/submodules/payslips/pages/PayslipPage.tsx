import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ArrowLeft, Banknote, Check, Download, RefreshCw, Trash2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { usePayslip, usePayslipMutations } from '@/hooks/queries/payroll/usePayslips';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { paths } from '@/routes/paths';
import { Button } from '@/components/ui/button';
import { ActionDialog } from '@/components/common/ActionDialog';
import { PageLoader } from '@/components/common/PageLoader';
import { MarkPaidDialog } from '../components/MarkPaidDialog';
import { PayslipDocument } from '../components/PayslipDocument';
import { payslipService } from '../services/payslip.service';
import { monthLabel } from '../utils/payslipMonth';

type Ask = 'confirm' | 'make-draft' | 'regenerate' | 'delete' | null;

/** /payroll/payslip/:id — one payslip as a statement, with the actions its status and the viewer allow (the server's `can` flags). */
export default function PayslipPage() {
  const navigate = useNavigate();
  const payslipId = Number(useParams().id);
  const { data: payslip, isPending, isError, error } = usePayslip(Number.isInteger(payslipId) ? payslipId : null);
  useLiveRefresh(LIVE_TOPICS.payroll, queryKeys.payroll.all, true);
  const mutations = usePayslipMutations();
  const [ask, setAsk] = useState<Ask>(null);
  const [paying, setPaying] = useState<number[] | null>(null);

  if (isPending) return <PageLoader />;
  if (isError || !payslip) {
    return (
      <div className="grid gap-3 rounded-2xl bg-card px-5 py-8 text-center shadow-card">
        <p role="alert" className="text-sm text-text-strong">{(error as Error | null)?.message ?? 'This payslip could not be opened.'}</p>
        <div><Button variant="outline" onClick={() => navigate(paths.payroll.payslips())}><ArrowLeft className="size-3.5" /> Back to Payslips</Button></div>
      </div>
    );
  }

  const { can } = payslip;
  const who = `${payslip.employee_name}'s ${monthLabel(payslip.period_start)} payslip`;
  const fail = (failure: Error) => toast.error(failure.message);
  const settle = { onError: fail, onSettled: () => setAsk(null) };
  const showSkipped = (skipped: string[]) => { if (skipped.length) toast.warning(skipped[0]); };
  const run = () => {
    if (ask === 'confirm') mutations.confirm.mutate([payslip.id], { ...settle, onSuccess: (result) => { if (result.done) toast.success('Payslip confirmed. The employee can now see it.'); showSkipped(result.skipped); } });
    if (ask === 'make-draft') mutations.makeDraft.mutate([payslip.id], { ...settle, onSuccess: (result) => { if (result.done) toast.success('Payslip is a draft again.'); showSkipped(result.skipped); } });
    if (ask === 'regenerate') mutations.regenerate.mutate(payslip.id, { ...settle, onSuccess: () => toast.success('Payslip made again from today\'s contract, attendance and leave.') });
    if (ask === 'delete') mutations.remove.mutate([payslip.id], { ...settle, onSuccess: (result) => { if (result.done) { toast.success('Payslip deleted.'); navigate(paths.payroll.payslips()); } showSkipped(result.skipped); } });
  };
  const busy = mutations.confirm.isPending || mutations.makeDraft.isPending || mutations.regenerate.isPending || mutations.remove.isPending;
  const TEXT: Record<Exclude<Ask, null>, { message: string; label: string }> = {
    confirm: { message: `Are you sure you want to confirm ${who}? Once confirmed, the employee can see it.`, label: 'Yes, Confirm' },
    'make-draft': { message: `Are you sure you want to make ${who} a draft again? The employee will no longer see it until it is confirmed.`, label: 'Yes, Make Draft' },
    regenerate: { message: `Make ${who} again? Its amounts are worked out again from today's contract, attendance and leave.`, label: 'Yes, Make Again' },
    delete: { message: `Are you sure you want to delete ${who}? This cannot be undone.`, label: 'Delete' },
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate(paths.payroll.payslips())}><ArrowLeft className="size-3.5" /> Payslips</Button>
        <div className="flex flex-wrap items-center gap-2">
          {can.download && <Button variant="outline" size="sm" onClick={() => void payslipService.downloadPdf(payslip.id).catch(fail)}><Download className="size-3.5" /> Download PDF</Button>}
          {can.regenerate && <Button variant="outline" size="sm" onClick={() => setAsk('regenerate')}><RefreshCw className="size-3.5" /> Make Again</Button>}
          {can.make_draft && <Button variant="outline" size="sm" onClick={() => setAsk('make-draft')}><Undo2 className="size-3.5" /> Make Draft</Button>}
          {can.delete && <Button variant="destructive" size="sm" onClick={() => setAsk('delete')}><Trash2 className="size-3.5" /> Delete</Button>}
          {can.confirm && <Button size="sm" onClick={() => setAsk('confirm')}><Check className="size-3.5" /> Confirm</Button>}
          {can.pay && <Button size="sm" onClick={() => setPaying([payslip.id])}><Banknote className="size-3.5" /> Mark As Paid</Button>}
        </div>
      </div>
      <PayslipDocument payslip={payslip} />
      <ActionDialog open={ask !== null} message={ask ? TEXT[ask].message : ''} confirmLabel={ask ? TEXT[ask].label : ''} tone={ask === 'delete' ? 'danger' : undefined} busy={busy}
        onConfirm={run} onOpenChange={(open) => !open && setAsk(null)} />
      <MarkPaidDialog ids={paying} onClose={() => setPaying(null)} onDone={(result) => { if (result.done) toast.success('Payslip marked as paid.'); showSkipped(result.skipped); }} />
    </div>
  );
}
