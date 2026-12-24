import { useEffect } from 'react';
import { Controller } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FieldWrapper, setServerErrors } from '@/components/common/form-field';
import { FileDrop } from '@/components/common/FileDrop';
import { CandidateDetailsFields } from '@/components/common/candidate-details';
import { careerApplicationSchema, type CareerApplicationValues } from '../schemas/careerApplication.schema';
import { useApplyMutation } from '@/hooks/queries/careers/useCareerOpenings';
import type { CareerApplicationInput, CareerOpening } from '../types/careers.types';

const RESUME_TYPES: Record<string, string> = {
  'application/pdf': 'PDF', 'application/msword': 'DOC',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
};
const RESUME_MAX_BYTES = 5 * 1024 * 1024;

const EMPTY: CareerApplicationValues = {
  name: '', email: '', phone: '', cover_note: '', gender: '', dob: '', portfolio_url: '', address: '', city: '', state: '', country: '', zip: '', resume: null,
  source_id: '', referred_by: '', referral_name: '',
};

interface Props { opening: CareerOpening | null; onClose: () => void; onApplied: () => void }

/**
 * The public careers page's apply form: the same candidate details block as the authenticated Add Candidate form (`CandidateDetailsFields`), but the Stage (Applied)
 * and Source (Company Careers Page) are fixed and shown locked, and the applicant may type an optional Referral Name instead of HR's Referred By dropdown.
 */
export function CareerApplyDialog({ opening, onClose, onApplied }: Props) {
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<CareerApplicationValues>(
    { resolver: zodResolver(careerApplicationSchema), defaultValues: EMPTY },
    { key: opening ? `career-apply:${opening.id}` : null, omit: ['resume'] },
  );
  const openingId = opening?.id;
  // Closing the form keeps what was typed (for this opening, in this browser tab) until the application is sent.
  useEffect(() => {
    if (openingId !== undefined) reset(applyDraft(EMPTY));
  }, [openingId]); // eslint-disable-line react-hooks/exhaustive-deps
  const mutation = useApplyMutation();

  const submit = handleSubmit(async (values) => {
    if (!opening) return;
    const body: CareerApplicationInput = {
      name: values.name.trim(), email: values.email.trim(), phone: values.phone.trim(), cover_note: values.cover_note.trim() || null,
      gender: values.gender, dob: values.dob, portfolio_url: values.portfolio_url.trim() || null,
      address: values.address.trim(), city: values.city.trim(), state: values.state.trim(), country: values.country.trim(), zip: values.zip.trim(),
      referral_name: values.referral_name.trim() || null,
    };
    try {
      await mutation.mutateAsync({ id: opening.id, body, resume: values.resume! });
      toast.success(`Thanks, ${body.name.split(' ')[0]}! Your application for "${opening.title}" has been received.`);
      clearDraft();
      reset(EMPTY);
      onApplied();
    } catch (error) {
      setServerErrors(error as Error, setError);
      toast.error((error as Error).message);
    }
  });

  const busy = mutation.isPending;
  const footer = <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Submitting…' : 'Submit Application'}</Button>;

  return (
    <Dialog open={!!opening} onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      {opening && (
        <DialogContent size="lg" className="sm:w-[700px]" title={`Apply — ${opening.title}`} footer={footer}>
          <form className="grid gap-x-6 gap-y-5 p-1 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <CandidateDetailsFields control={control} variant="public" stageName="Applied" sourceName="Company Careers Page" />

            <Controller control={control} name="resume" render={({ field, fieldState }) => (
              <FieldWrapper id="career-resume" label="Resume" required error={fieldState.error?.message} className="sm:col-span-2">
                <FileDrop id="career-resume" files={field.value ? [field.value] : []} onChange={(files) => field.onChange(files[0] ?? null)}
                  types={RESUME_TYPES} accept=".pdf,.doc,.docx" maxBytes={RESUME_MAX_BYTES} maxFiles={1} invalid={!!fieldState.error} />
              </FieldWrapper>
            )} />

            <ControlledField control={control} name="cover_note" type="textarea" label="Cover Note" rows={3} maxLength={5000} className="sm:col-span-2"
              placeholder="Tell us why you're a great fit for this role" />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
