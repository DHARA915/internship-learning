import type { Control } from 'react-hook-form';
import { ControlledDigitsField, ControlledField, FormField } from '@/components/common/form-field';
import type { Option } from '@/types/common.types';
import { ZIP_MAX_LENGTH } from '@/utils/zipCode';
import type { CandidateDetailsValues } from './candidateDetails.schema';

const GENDER_OPTIONS: Option[] = ['Male', 'Female', 'Other'].map((gender) => ({ value: gender, label: gender }));

type ManualProps = {
  variant: 'manual';
  /** Where the candidate came from: HR chooses (and may create one on the spot). */
  sourceOptions: Option[];
  onCreateSource: () => void;
  /** Referred By is an employee HR picks. */
  employeeOptions: Option[];
};
type PublicProps = {
  variant: 'public';
  /** What the careers page files the application under: shown, not editable. */
  stageName: string;
  sourceName: string;
};
type Props<Values extends CandidateDetailsValues> = { control: Control<Values> } & (ManualProps | PublicProps);

/**
 * The details block of a candidate, shared by Add / Edit Candidate (`variant="manual"`) and the careers page's apply form (`variant="public"`), so both
 * collect the same fields the same way. Manual: a Source dropdown and a Referred By employee dropdown. Public: the Stage and Source are fixed (shown, locked),
 * and Referral Name is an optional text the applicant types. The parent adds what is its own (recruitment, resume, cover note, status).
 */
export function CandidateDetailsFields<Values extends CandidateDetailsValues>({ control: formControl, ...props }: Props<Values>) {
  // One block serves several form shapes; they all contain these text fields.
  const control = formControl as unknown as Control<CandidateDetailsValues>;
  return (
    <>
      <ControlledField control={control} name="name" type="text" label="Name" required maxLength={150} placeholder="Full name" />
      <ControlledField control={control} name="email" type="email" label="Email" required maxLength={150} placeholder="name@example.com" />
      <ControlledField control={control} name="phone" type="tel" inputMode="numeric" label="Phone" required maxLength={10} placeholder="9876543210" />
      <ControlledField control={control} name="gender" type="select" label="Gender" required options={GENDER_OPTIONS} placeholder="Select gender" />
      <ControlledField control={control} name="dob" type="date" label="Date of Birth" required max={new Date().toISOString().slice(0, 10)} />
      <ControlledField control={control} name="portfolio_url" type="url" label="Portfolio / LinkedIn" maxLength={200} placeholder="https://…" />
      {props.variant === 'manual' ? (
        <>
          <ControlledField control={control} name="source_id" type="select" label="Source" required options={props.sourceOptions} placeholder="Select source" createLabel="Create source" onCreate={props.onCreateSource} />
          <ControlledField control={control} name="referred_by" type="select" label="Referred By" options={props.employeeOptions} placeholder="Select employee" />
        </>
      ) : (
        <>
          <FormField name="stage" type="text" label="Stage" value={props.stageName} disabled />
          <FormField name="source" type="text" label="Source" value={props.sourceName} disabled />
          <ControlledField control={control} name="referral_name" type="text" label="Referral Name" maxLength={150} placeholder="Who referred you? (optional)" className="sm:col-span-2" />
        </>
      )}
      <ControlledField control={control} name="address" type="text" label="Address" required maxLength={255} placeholder="Street address" className="sm:col-span-2" />
      <ControlledField control={control} name="city" type="text" label="City" required maxLength={30} />
      <ControlledField control={control} name="state" type="text" label="State" required maxLength={30} />
      <ControlledField control={control} name="country" type="text" label="Country" required maxLength={30} />
      <ControlledDigitsField control={control} name="zip" label="Zip Code" required maxLength={ZIP_MAX_LENGTH} placeholder="560001" autoComplete="postal-code" />
    </>
  );
}
