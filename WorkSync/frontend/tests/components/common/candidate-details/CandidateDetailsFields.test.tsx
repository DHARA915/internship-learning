import { render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { CandidateDetailsFields, candidateDetailsShape, checkCandidateDetails, type CandidateDetailsValues } from '@/components/common/candidate-details';

const EMPTY: CandidateDetailsValues = {
  name: '', email: '', phone: '', gender: '', dob: '', portfolio_url: '', address: '', city: '', state: '', country: '', zip: '', source_id: '', referred_by: '', referral_name: '',
};

function Manual() {
  const { control } = useForm<CandidateDetailsValues>({ defaultValues: EMPTY });
  return <CandidateDetailsFields control={control} variant="manual" sourceOptions={[{ value: '1', label: 'LinkedIn' }]} onCreateSource={vi.fn()} employeeOptions={[{ value: '3', label: 'Daniel Nguyen' }]} />;
}
function Public() {
  const { control } = useForm<CandidateDetailsValues>({ defaultValues: EMPTY });
  return <CandidateDetailsFields control={control} variant="public" stageName="Applied" sourceName="Company Careers Page" />;
}

describe('CandidateDetailsFields', () => {
  it('manual: HR chooses the Source and Referred By from dropdowns; there is no Referral Name or locked Stage', () => {
    render(<Manual />);
    expect(screen.getByRole('combobox', { name: /Source/ })).toBeEnabled();
    expect(screen.getByRole('combobox', { name: /Referred By/ })).toBeEnabled();
    expect(screen.queryByLabelText('Referral Name')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Stage')).not.toBeInTheDocument();
  });

  it('public: the Stage and Source are fixed and locked, and the optional Referral Name replaces the Referred By dropdown', () => {
    render(<Public />);
    expect(screen.getByLabelText('Stage')).toHaveValue('Applied');
    expect(screen.getByLabelText('Stage')).toBeDisabled();
    expect(screen.getByLabelText('Source')).toHaveValue('Company Careers Page');
    expect(screen.getByLabelText('Source')).toBeDisabled();
    expect(screen.getByLabelText('Referral Name')).toBeEnabled();
    expect(screen.queryByRole('combobox', { name: /Referred By/ })).not.toBeInTheDocument();
  });

  it('both share the same personal fields, with a digits-only zip code', () => {
    for (const side of [<Manual key="m" />, <Public key="p" />]) {
      const { unmount } = render(side);
      for (const label of ['Name', 'Email', 'Phone', 'Gender', 'Date of Birth', 'Portfolio / LinkedIn', 'Address', 'City', 'State', 'Country', 'Zip Code']) {
        expect(screen.getAllByText(new RegExp(`^${label.replace(/[/]/g, '\\/')}`)).length).toBeGreaterThan(0);
      }
      expect(screen.getByLabelText(/Zip Code/)).toHaveAttribute('inputmode', 'numeric');
      unmount();
    }
  });
});

describe('checkCandidateDetails', () => {
  const schema = (wording: 'candidate' | 'applicant') => z.object(candidateDetailsShape).superRefine((value, context) => checkCandidateDetails(value, context, wording));
  const problems = (wording: 'candidate' | 'applicant', patch: Partial<CandidateDetailsValues>) => {
    const result = schema(wording).safeParse({ ...EMPTY, name: 'N', email: 'n@example.com', phone: '9876543210', gender: 'Female', dob: '1995-05-20', address: 'a', city: 'c', state: 's', country: 'i', zip: '560001', ...patch });
    return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
  };

  it('addresses the candidate or the applicant', () => {
    expect(problems('candidate', { name: '' }).name).toBe("Enter the candidate's name");
    expect(problems('applicant', { name: '' }).name).toBe('Enter your name');
    expect(problems('applicant', { zip: '' }).zip).toBe('Enter your zip code');
  });

  it('refuses a zip code with letters, spaces or symbols, or of the wrong length, and takes 4 to 10 digits', () => {
    for (const zip of ['56A001', '560 001', '560-001', '123', '12345678901']) expect(problems('candidate', { zip }).zip).toBe('Enter the zip code using digits only (4 to 10 digits)');
    expect(problems('candidate', { zip: '5600' })).toEqual({});
    expect(problems('candidate', { zip: '1234567890' })).toEqual({});
  });
});
