import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { usePayrollSettings, usePayrollSettingsMutation } from '@/hooks/queries/payroll/usePayrollSettings';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { Button } from '@/components/ui/button';
import { ActionDialog } from '@/components/common/ActionDialog';
import { PageTitle } from '@/components/common/PageTitle';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { OVERTIME_MULTIPLIER_MAX, OVERTIME_MULTIPLIER_MIN, payrollSettingSchema, type PayrollSettingValues } from '../schemas/payrollSetting.schema';

/**
 * Payroll → Configuration → Settings tab: choices that apply to every payslip. The overtime multiplier, and the company's PF and gratuity rates used for the CTC of contracts that count them.
 * The HR executive reads it; the HR manager and Admin change it. An edit-only form, so it keeps no draft.
 */
export function PayrollSettingsPanel({ tabs }: { tabs: ReactNode }) {
  const { can } = usePermission();
  const canEdit = can(P.payrollSetting.edit);
  const settings = usePayrollSettings();
  const save = usePayrollSettingsMutation();
  useLiveRefresh(LIVE_TOPICS.payroll, queryKeys.payroll.settings(), true);
  const { control, handleSubmit, reset, setError } = useForm<PayrollSettingValues>({
    resolver: zodResolver(payrollSettingSchema), defaultValues: { overtime_multiplier: '', employer_pf_percent: '', gratuity_percent: '' }, mode: 'onTouched',
  });
  useEffect(() => { if (settings.data) reset({ overtime_multiplier: String(settings.data.overtime_multiplier), employer_pf_percent: String(settings.data.employer_pf_percent), gratuity_percent: String(settings.data.gratuity_percent) }); }, [settings.data, reset]);

  // Saving changes every payslip made or made again from now on, so the values are checked first and held until the person confirms.
  const [pending, setPending] = useState<PayrollSettingValues | null>(null);
  const submit = handleSubmit((values) => setPending(values));
  const confirmSave = () => {
    if (!pending) return;
    save.mutate({ overtime_multiplier: Number(pending.overtime_multiplier), employer_pf_percent: Number(pending.employer_pf_percent), gratuity_percent: Number(pending.gratuity_percent) }, {
      onSuccess: () => { setPending(null); toast.success('Payroll settings saved. They apply to payslips made from now on.'); },
      onError: (error) => { setPending(null); setServerErrors(error, setError); toast.error(error.message); },
    });
  };

  return (
    <div>
      <PageTitle value="Payroll Configuration" />
      {/* Same height as the other tabs' title bar (their search box and Create button), so the heading and tabs do not jump when switching tabs. */}
      <div className="mb-6 flex min-h-[38px] flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">Payroll Configuration</h1>
      </div>
      {tabs}
      <section aria-label="Payroll settings" className="max-w-xl rounded-2xl bg-card px-5 py-5 shadow-card">
        <h2 className="text-base font-semibold text-text-strong">Payroll Settings</h2>
        <p className="mt-1 text-sm text-text-soft">Choices that apply to every payslip.</p>
        {settings.isPending ? <p className="mt-4 text-sm text-text-soft">Loading…</p> : (
          <form className="mt-4 grid gap-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <ControlledField control={control} name="overtime_multiplier" type="number" id="ps-overtime" label="Overtime Pay Multiplier" required disabled={!canEdit}
              min={OVERTIME_MULTIPLIER_MIN} max={OVERTIME_MULTIPLIER_MAX} step={0.01} placeholder="1.5"
              helperText="Approved overtime hours are paid at the hourly rate × this number (basic ÷ working days ÷ shift hours). 1.5 means time and a half. From 1 to 5." />
            <ControlledField control={control} name="employer_pf_percent" type="number" id="ps-employer-pf" label="Employer PF (% of basic)" required disabled={!canEdit}
              min={0} max={100} step={0.01} placeholder="12"
              helperText="The company's PF, counted in the CTC of a contract whose Employer contributions box is ticked. It never lowers take-home pay. From 0 to 100." />
            <ControlledField control={control} name="gratuity_percent" type="number" id="ps-gratuity" label="Gratuity (% of basic)" required disabled={!canEdit}
              min={0} max={100} step={0.01} placeholder="4.81"
              helperText="Gratuity set aside by the company, counted in the CTC the same way. About 4.81% of basic. From 0 to 100." />
            {canEdit && <div className="flex justify-end"><Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Button></div>}
          </form>
        )}
      </section>
      <ActionDialog open={pending !== null} title="Save payroll settings?" confirmLabel="Save" busy={save.isPending} onConfirm={confirmSave} onOpenChange={(open) => { if (!open) setPending(null); }}
        message="These settings will be used for every payslip made or made again from now on (overtime pay, and the employer PF and gratuity in the CTC). Payslips already made keep their figures. Do you want to save them?" />
    </div>
  );
}
