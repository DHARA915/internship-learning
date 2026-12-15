import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FieldWrapper, setServerErrors } from '@/components/common/form-field';
import { FileDrop } from '@/components/common/FileDrop';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useRecruitments } from '@/hooks/queries/recruitment/useRecruitments';
import { useRecruitmentList } from '@/hooks/queries/recruitment/useRecruitmentLists';
import { useCandidateMutations } from '@/hooks/queries/recruitment/useCandidates';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { NameFormDialog, rejectionReasonList, sourceList, type NameRow } from '@/modules/recruitment';
import { CANDIDATE_STATUS_OPTIONS } from '../constants/candidate.status';
import { candidateSchema, type CandidateValues } from '../schemas/candidate.schema';
import { CANDIDATE_GENDERS, type Candidate, type CandidateInput } from '../types/candidate.types';
import { CandidateNotesPanel } from './CandidateNotesPanel';
import { CandidateSkillZonePanel } from './CandidateSkillZonePanel';

const GENDER_OPTIONS = CANDIDATE_GENDERS.map((gender) => ({ value: gender, label: gender }));

/** What the form is doing: Add Candidate or Edit Candidate (the recruitment is fixed at create and never changed afterwards). */
export type CandidateFormTarget = { mode: 'create' } | { mode: 'edit'; row: Candidate } | null;

const RESUME_TYPES: Record<string, string> = {
  'application/pdf': 'PDF', 'application/msword': 'DOC',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
};
const RESUME_MAX_BYTES = 5 * 1024 * 1024;

const EMPTY: CandidateValues = {
  recruitment_id: '', name: '', email: '', phone: '', source_id: '', cover_note: '', resume: null, status: 'applied', rejection_reason_id: '',
  gender: '', dob: '', portfolio_url: '', address: '', city: '', state: '', country: '', zip: '', referred_by: '',
};
const valuesOf = (candidate: Candidate): CandidateValues => ({
  recruitment_id: String(candidate.recruitment_id), name: candidate.name, email: candidate.email, phone: candidate.phone,
  source_id: candidate.source_id ? String(candidate.source_id) : '', cover_note: candidate.cover_note ?? '', resume: null,
  status: candidate.status, rejection_reason_id: candidate.rejection_reason_id ? String(candidate.rejection_reason_id) : '',
  gender: candidate.gender ?? '', dob: candidate.dob ?? '', portfolio_url: candidate.portfolio_url ?? '',
  address: candidate.address ?? '', city: candidate.city ?? '', state: candidate.state ?? '', country: candidate.country ?? '', zip: candidate.zip ?? '',
  referred_by: candidate.referred_by ? String(candidate.referred_by) : '',
});

interface Props { target: CandidateFormTarget; onClose: () => void; canEdit?: boolean }

/** Add Candidate (an application to an open recruitment) / Edit Candidate (contact details, source, status — the recruitment and stage are fixed; moving stages is the Pipeline board). Editing an existing candidate also shows their Notes and Skill Zone (the same panels as the Record Detail window). */
export function CandidateFormDialog({ target, onClose, canEdit = false }: Props) {
  const editing = target?.mode === 'edit' ? target.row : null;
  const mode = target?.mode === 'edit' ? 'edit' : 'create';

  const [creating, setCreating] = useState<'source' | 'reason' | null>(null);
  const hasSavedResume = useRef(false);
  const resolver: Resolver<CandidateValues> = (formValues, context, options) => zodResolver(candidateSchema(mode, hasSavedResume.current))(formValues, context, options);
  const { control, handleSubmit, reset, setError, setValue } = useForm<CandidateValues>({ resolver, defaultValues: EMPTY });
  const values = useWatch({ control }) as CandidateValues;

  const filledFor = useRef<string | null>(null);
  useEffect(() => {
    const key = target ? (target.mode === 'edit' ? `edit-${target.row.id}` : 'create') : null;
    if (!key) { filledFor.current = null; return; }
    if (filledFor.current === key) return;
    filledFor.current = key;
    hasSavedResume.current = !!editing;
    reset(editing ? valuesOf(editing) : EMPTY);
  }, [target, editing, reset]);

  useEffect(() => {
    if (values.status !== 'rejected' && values.rejection_reason_id) setValue('rejection_reason_id', '');
  }, [values.status, values.rejection_reason_id, setValue]);

  const recruitments = useRecruitments({ status: 'open', page: 1, per_page: 100 }, !!target && mode === 'create');
  // A job's open/published state can change elsewhere while this list sits cached, so follow the live topic to pick that up at once.
  useLiveRefresh(LIVE_TOPICS.recruitment, queryKeys.recruitment.all, !!target && mode === 'create');
  // A candidate can only apply to a recruitment whose job is published (candidates are not accepted while the job is not).
  const recruitmentOptions = (recruitments.data?.data ?? []).filter((recruitment) => recruitment.open_job_is_published)
    .map((recruitment) => ({ value: String(recruitment.id), label: `${recruitment.title} (${recruitment.open_job_title})` }));
  const sources = useRecruitmentList(sourceList, { active: 'true' }, !!target);
  const sourceOptions = (sources.data ?? []).map((source) => ({ value: String(source.id), label: source.name }));
  const reasons = useRecruitmentList(rejectionReasonList, { active: 'true' }, !!target && mode === 'edit');
  const reasonOptions = (reasons.data ?? []).map((reason) => ({ value: String(reason.id), label: reason.name }));
  const { data: lookups } = useEmployeeLookups();
  const employeeOptions = (lookups?.managers ?? []).map((employee) => ({ value: String(employee.id), label: employee.name }));

  const saved = editing && hasSavedResume.current ? [{ id: editing.id, name: 'Resume on file', url: editing.resume_url }] : [];
  const mutations = useCandidateMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;

  const submit = (another: boolean) => handleSubmit(async (formValues) => {
    const body: CandidateInput = {
      ...(mode === 'create' ? { recruitment_id: Number(formValues.recruitment_id) } : {}),
      name: formValues.name.trim(), email: formValues.email.trim(), phone: formValues.phone.trim(),
      source_id: Number(formValues.source_id), cover_note: formValues.cover_note.trim() || null,
      gender: formValues.gender as CandidateInput['gender'], dob: formValues.dob, portfolio_url: formValues.portfolio_url.trim() || null,
      address: formValues.address.trim(), city: formValues.city.trim(), state: formValues.state.trim(),
      country: formValues.country.trim(), zip: formValues.zip.trim(),
      referred_by: formValues.referred_by ? Number(formValues.referred_by) : null,
      ...(mode === 'edit' ? { status: formValues.status, rejection_reason_id: formValues.status === 'rejected' ? Number(formValues.rejection_reason_id) : null } : {}),
    };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    try {
      if (editing) {
        await mutations.update.mutateAsync({ id: editing.id, body, file: formValues.resume });
        toast.success(`"${body.name}" updated.`);
      } else {
        await mutations.create.mutateAsync({ body, file: formValues.resume! });
        toast.success(`"${body.name}" added.`);
      }
      if (another) reset(EMPTY); else onClose();
    } catch (error) {
      fail(error as Error);
    }
  })();

  const title = editing ? 'Edit Candidate' : 'Add Candidate';
  const footer = (
    <>
      {mode === 'create' && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
      <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
    </>
  );

  return (
    <>
      <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
        {target && (
          <DialogContent size="lg" className="sm:w-[700px]" title={title} footer={footer}>
            <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
              {mode === 'create'
                ? <ControlledField control={control} name="recruitment_id" type="select" label="Recruitment" required options={recruitmentOptions} placeholder="Select recruitment" className="sm:col-span-2" />
                : <FieldWrapper id="candidate-recruitment" label="Recruitment"><p className="text-sm text-text-body">{editing!.recruitment_title} — {editing!.stage_name}</p></FieldWrapper>}

              <ControlledField control={control} name="name" type="text" label="Name" required maxLength={150} placeholder="Full name" />
              <ControlledField control={control} name="email" type="email" label="Email" required maxLength={150} placeholder="name@example.com" />
              <ControlledField control={control} name="phone" type="tel" inputMode="numeric" label="Phone" required maxLength={10} placeholder="9876543210" />
              <ControlledField control={control} name="source_id" type="select" label="Source" required options={sourceOptions} placeholder="Select source"
                createLabel="Create source" onCreate={() => setCreating('source')} />
              <ControlledField control={control} name="gender" type="select" label="Gender" required options={GENDER_OPTIONS} placeholder="Select gender" />
              <ControlledField control={control} name="dob" type="date" label="Date of Birth" required max={new Date().toISOString().slice(0, 10)} />
              <ControlledField control={control} name="portfolio_url" type="url" label="Portfolio / LinkedIn" maxLength={200} placeholder="https://…" />
              <ControlledField control={control} name="referred_by" type="select" label="Referred By" options={employeeOptions} placeholder="Select employee" />
              <ControlledField control={control} name="address" type="text" label="Address" required maxLength={255} placeholder="Street address" className="sm:col-span-2" />
              <ControlledField control={control} name="city" type="text" label="City" required maxLength={30} />
              <ControlledField control={control} name="state" type="text" label="State" required maxLength={30} />
              <ControlledField control={control} name="country" type="text" label="Country" required maxLength={30} />
              <ControlledField control={control} name="zip" type="text" label="Zip Code" required maxLength={30} />

              {mode === 'edit' && (
                <>
                  <ControlledField control={control} name="status" type="select" label="Status" required clearable={false} options={CANDIDATE_STATUS_OPTIONS} />
                  {values.status === 'rejected' && (
                    <ControlledField control={control} name="rejection_reason_id" type="select" label="Rejection Reason" required options={reasonOptions} placeholder="Select reason"
                      createLabel="Create reason" onCreate={() => setCreating('reason')} />
                  )}
                </>
              )}

              <Controller control={control} name="resume" render={({ field, fieldState }) => (
                <FieldWrapper id="candidate-resume" label="Resume" required={mode === 'create'} error={fieldState.error?.message} className="sm:col-span-2">
                  <FileDrop id="candidate-resume" files={field.value ? [field.value] : []} onChange={(files) => field.onChange(files[0] ?? null)}
                    saved={saved} onRemoveSaved={() => { hasSavedResume.current = false; setValue('resume', null); }}
                    types={RESUME_TYPES} accept=".pdf,.doc,.docx" maxBytes={RESUME_MAX_BYTES} maxFiles={1} invalid={!!fieldState.error} />
                </FieldWrapper>
              )} />

              <ControlledField control={control} name="cover_note" type="textarea" label="Cover Note" rows={3} maxLength={5000} className="sm:col-span-2" />
              <Button variant="bare" type="submit" className="hidden" />
            </form>

            {editing && (
              <div className="mt-4 grid gap-4 border-t border-border pt-4">
                <CandidateNotesPanel candidateId={editing.id} canEdit={canEdit} />
                <CandidateSkillZonePanel candidateId={editing.id} canEdit={canEdit} />
              </div>
            )}
          </DialogContent>
        )}
      </Dialog>

      <NameFormDialog list={sourceList} target={creating === 'source' ? 'new' : null} onClose={() => setCreating(null)} nounTitle="Source" plural="sources"
        onCreated={(row: NameRow) => { setValue('source_id', String(row.id), { shouldValidate: true }); setCreating(null); }} />
      <NameFormDialog list={rejectionReasonList} target={creating === 'reason' ? 'new' : null} onClose={() => setCreating(null)} nounTitle="Rejection Reason" plural="rejection reasons"
        onCreated={(row: NameRow) => { setValue('rejection_reason_id', String(row.id), { shouldValidate: true }); setCreating(null); }} />
    </>
  );
}
