import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CareerApplyDialog } from '@/modules/careers/components/CareerApplyDialog';
import type { CareerOpening } from '@/modules/careers/types/careers.types';

const state = vi.hoisted(() => ({ apply: vi.fn() }));
vi.mock('@/hooks/queries/careers/useCareerOpenings', () => ({ useApplyMutation: () => ({ mutateAsync: state.apply, isPending: false }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const OPENING: CareerOpening = {
  id: 9, title: 'Backend Engineer - Round 1', description: null, open_job_title: 'Backend Engineer', department_id: null, department_name: null,
  job_position_id: null, job_position_name: null, vacancies: 1, employment_type: 'full_time', location: null, experience_min: null, experience_max: null,
  salary_min: null, salary_max: null, requirements: null, closing_date: null, created_at: '2027-01-14T09:00:00Z',
};
const onClose = vi.fn();
const onApplied = vi.fn();
const pdf = new File(['%PDF'], 'resume.pdf', { type: 'application/pdf' });
const pick = async (name: RegExp, option: string) => { await userEvent.click(screen.getByRole('combobox', { name })); await userEvent.click(await screen.findByRole('option', { name: option })); };

beforeEach(() => { vi.clearAllMocks(); });

describe('CareerApplyDialog', () => {
  it('shows what is missing and sends nothing', async () => {
    render(<CareerApplyDialog opening={OPENING} onClose={onClose} onApplied={onApplied} />);
    await userEvent.click(screen.getByRole('button', { name: 'Submit Application' }));
    expect(await screen.findByText('Enter your name')).toBeInTheDocument();
    expect(screen.getByText('Attach your resume')).toBeInTheDocument();
    expect(state.apply).not.toHaveBeenCalled();
  });

  it('a valid submit sends the exact payload and closes', async () => {
    render(<CareerApplyDialog opening={OPENING} onClose={onClose} onApplied={onApplied} />);
    await userEvent.type(screen.getByLabelText(/^Name/), 'Nina Patel');
    await userEvent.type(screen.getByLabelText(/Email/), 'nina@example.com');
    await userEvent.type(screen.getByLabelText(/Phone/), '9876543210');
    await pick(/Gender/, 'Female');
    await userEvent.type(screen.getByLabelText(/Date of Birth/), '1995-05-20');
    await userEvent.type(screen.getByLabelText(/^Address/), '12 Baker Street');
    await userEvent.type(screen.getByLabelText(/^City/), 'Bengaluru');
    await userEvent.type(screen.getByLabelText(/^State/), 'Karnataka');
    await userEvent.type(screen.getByLabelText(/^Country/), 'India');
    await userEvent.type(screen.getByLabelText(/Zip Code/), '560001');
    await userEvent.upload(screen.getByLabelText('Attachments'), pdf);

    state.apply.mockResolvedValue(undefined);
    await userEvent.click(screen.getByRole('button', { name: 'Submit Application' }));

    expect(state.apply).toHaveBeenCalledWith({
      id: 9,
      body: {
        name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', cover_note: null, gender: 'Female', dob: '1995-05-20',
        portfolio_url: null, address: '12 Baker Street', city: 'Bengaluru', state: 'Karnataka', country: 'India', zip: '560001', referral_name: null,
      },
      resume: pdf,
    });
    expect(onApplied).toHaveBeenCalled();
  });

  it('shows the stage and source as fixed, locked fields, and no Referred By dropdown', () => {
    render(<CareerApplyDialog opening={OPENING} onClose={onClose} onApplied={onApplied} />);
    expect(screen.getByLabelText('Stage')).toHaveValue('Applied');
    expect(screen.getByLabelText('Stage')).toBeDisabled();
    expect(screen.getByLabelText('Source')).toHaveValue('Company Careers Page');
    expect(screen.getByLabelText('Source')).toBeDisabled();
    expect(screen.queryByRole('combobox', { name: /Referred By/ })).not.toBeInTheDocument();
  });

  it('takes an optional Referral Name and sends it trimmed', async () => {
    render(<CareerApplyDialog opening={OPENING} onClose={onClose} onApplied={onApplied} />);
    expect(screen.getByLabelText('Referral Name')).not.toBeRequired();
    await userEvent.type(screen.getByLabelText(/^Name/), 'Nina Patel');
    await userEvent.type(screen.getByLabelText(/Email/), 'nina@example.com');
    await userEvent.type(screen.getByLabelText(/Phone/), '9876543210');
    await pick(/Gender/, 'Female');
    await userEvent.type(screen.getByLabelText(/Date of Birth/), '1995-05-20');
    await userEvent.type(screen.getByLabelText(/^Address/), '12 Baker Street');
    await userEvent.type(screen.getByLabelText(/^City/), 'Bengaluru');
    await userEvent.type(screen.getByLabelText(/^State/), 'Karnataka');
    await userEvent.type(screen.getByLabelText(/^Country/), 'India');
    await userEvent.type(screen.getByLabelText(/Zip Code/), '560001');
    await userEvent.type(screen.getByLabelText('Referral Name'), '  Priya Rao  ');
    await userEvent.upload(screen.getByLabelText('Attachments'), pdf);
    state.apply.mockResolvedValue(undefined);
    await userEvent.click(screen.getByRole('button', { name: 'Submit Application' }));
    expect(state.apply).toHaveBeenCalledWith(expect.objectContaining({ body: expect.objectContaining({ referral_name: 'Priya Rao' }) }));
  });

  it('the zip code takes digits only: letters and symbols are dropped as they are typed or pasted', async () => {
    render(<CareerApplyDialog opening={OPENING} onClose={onClose} onApplied={onApplied} />);
    const zip = screen.getByLabelText(/Zip Code/);
    await userEvent.type(zip, '56a0-00 1b');
    expect(zip).toHaveValue('560001');
    await userEvent.clear(zip);
    await userEvent.type(zip, '123');
    await userEvent.click(screen.getByRole('button', { name: 'Submit Application' }));
    expect(await screen.findByText('Enter the zip code using digits only (4 to 10 digits)')).toBeInTheDocument();
    expect(state.apply).not.toHaveBeenCalled();
  });
});
