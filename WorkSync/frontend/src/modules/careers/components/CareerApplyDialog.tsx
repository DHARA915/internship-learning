import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FieldWrapper, setServerErrors } from '@/components/common/form-field';
import { FileDrop } from '@/components/common/FileDrop';
import { GENDER_OPTIONS } from '../constants/careers.options';
import { careerApplicationSchema, type CareerApplicationValues } from '../schemas/careerApplication.schema';
import { useApplyMutation } from '../hooks/useCareerOpenings';
import type { CareerApplicationInput, CareerOpening } from '../types/careers.types';

const RESUME_TYPES: Record<string, string> = {
  'application/pdf': 'PDF', 'application/msword': 'DOC',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
};
const RESUME_MAX_BYTES = 5 * 1024 * 1024;

const EMPTY: CareerApplicationValues = {
  name: '', email: '', phone: '', cover_note: '', gender: '', dob: '', portfolio_url: '', address: '', city: '', state: '', country: '', zip: '', resume: null,
};

interface Props { opening: CareerOpening | null; onClose: () => void; onApplied: () => void }

/** The public careers page's apply form: the same candidate details the authenticated Add Candidate form collects, minus the source, referred-by and status (all HR-only). */
export function CareerApplyDialog({ opening, onClose, onApplied }: Props) {
  const { control, handleSubmit, reset, setError } = useForm<CareerApplicationValues>({ resolver: zodResolver(careerApplicationSchema), defaultValues: EMPTY });
  const mutation = useApplyMutation();

  const submit = handleSubmit(async (values) => {
    if (!opening) return;
    const body: CareerApplicationInput = {
      name: values.name.trim(), email: values.email.trim(), phone: values.phone.trim(), cover_note: values.cover_note.trim() || null,
      gender: values.gender, dob: values.dob, portfolio_url: values.portfolio_url.trim() || null,
      address: values.address.trim(), city: values.city.trim(), state: values.state.trim(), country: values.country.trim(), zip: values.zip.trim(),
    };
    try {
      await mutation.mutateAsync({ id: opening.id, body, resume: values.resume! });
      toast.success(`Thanks, ${body.name.split(' ')[0]}! Your application for "${opening.title}" has been received.`);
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
    <Dialog open={!!opening} onOpenChange={(open) => { if (!open && !busy) { reset(EMPTY); onClose(); } }}>
      {opening && (
        <DialogContent size="lg" className="sm:w-[700px]" title={`Apply — ${opening.title}`} footer={footer}>
          <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <ControlledField control={control} name="name" type="text" label="Name" required maxLength={150} placeholder="Full name" />
            <ControlledField control={control} name="email" type="email" label="Email" required maxLength={150} placeholder="name@example.com" />
            <ControlledField control={control} name="phone" type="tel" inputMode="numeric" label="Phone" required maxLength={10} placeholder="9876543210" />
            <ControlledField control={control} name="gender" type="select" label="Gender" required options={GENDER_OPTIONS} placeholder="Select gender" />
            <ControlledField control={control} name="dob" type="date" label="Date of Birth" required max={new Date().toISOString().slice(0, 10)} />
            <ControlledField control={control} name="portfolio_url" type="url" label="Portfolio / LinkedIn" maxLength={200} placeholder="https://…" />
            <ControlledField control={control} name="address" type="text" label="Address" required maxLength={255} placeholder="Street address" className="sm:col-span-2" />
            <ControlledField control={control} name="city" type="text" label="City" required maxLength={30} />
            <ControlledField control={control} name="state" type="text" label="State" required maxLength={30} />
            <ControlledField control={control} name="country" type="text" label="Country" required maxLength={30} />
            <ControlledField control={control} name="zip" type="text" label="Zip Code" required maxLength={30} />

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
