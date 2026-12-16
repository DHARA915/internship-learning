import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CareerDetailDrawer } from '@/modules/careers/components/CareerDetailDrawer';
import type { CareerOpening } from '@/modules/careers/types/careers.types';

const OPENING: CareerOpening = {
  id: 9, title: 'Backend Engineer - Round 1', description: '<p>Build the <strong>API</strong>.</p>', open_job_title: 'Backend Engineer',
  department_id: 1, department_name: 'Engineering', job_position_id: 2, job_position_name: 'Backend Developer',
  vacancies: 2, employment_type: 'full_time', location: 'Bengaluru', experience_min: 1, experience_max: 4, salary_min: 800000, salary_max: 1400000,
  requirements: 'Node.js', closing_date: '2027-03-01', created_at: '2027-01-14T09:00:00Z',
};

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2027-02-01T09:00:00')); });
afterEach(() => vi.useRealTimers());

describe('CareerDetailDrawer', () => {
  it('shows the role at a glance, including the last day to apply', () => {
    render(<CareerDetailDrawer opening={OPENING} onClose={vi.fn()} onApply={vi.fn()} />);
    expect(screen.getByText('Apply before').nextSibling).toHaveTextContent('Mar. 1, 2027');
    expect(screen.getByText('Job type').nextSibling).toHaveTextContent('Full-Time');
    expect(screen.getByText('Location').nextSibling).toHaveTextContent('Bengaluru');
    expect(screen.getByText('Openings').nextSibling).toHaveTextContent('2');
  });

  it('shows the description with its formatting, and the requirements', () => {
    render(<CareerDetailDrawer opening={OPENING} onClose={vi.fn()} onApply={vi.fn()} />);
    expect(screen.getByText('API').tagName).toBe('STRONG');
    expect(screen.getByText('Node.js')).toBeInTheDocument();
  });

  it('shows a description saved as plain text as paragraphs', () => {
    render(<CareerDetailDrawer opening={{ ...OPENING, description: 'Line one\n\nLine two' }} onClose={vi.fn()} onApply={vi.fn()} />);
    expect(screen.getByText('Line one').tagName).toBe('P');
    expect(screen.getByText('Line two').tagName).toBe('P');
  });

  it('leaves out what the opening does not have', () => {
    render(<CareerDetailDrawer opening={{ ...OPENING, closing_date: null, location: null, description: null, requirements: null, salary_min: null, salary_max: null }} onClose={vi.fn()} onApply={vi.fn()} />);
    expect(screen.queryByText('Apply before')).not.toBeInTheDocument();
    expect(screen.queryByText('About the role')).not.toBeInTheDocument();
    expect(screen.queryByText('Salary')).not.toBeInTheDocument();
  });

  it('warns when the opening is about to close', () => {
    const { rerender } = render(<CareerDetailDrawer opening={{ ...OPENING, closing_date: '2027-02-04' }} onClose={vi.fn()} onApply={vi.fn()} />);
    expect(screen.getByText('Closes in 3 days')).toBeInTheDocument();
    rerender(<CareerDetailDrawer opening={{ ...OPENING, closing_date: '2027-02-01' }} onClose={vi.fn()} onApply={vi.fn()} />);
    expect(screen.getByText('Closes today')).toBeInTheDocument();
    rerender(<CareerDetailDrawer opening={OPENING} onClose={vi.fn()} onApply={vi.fn()} />);
    expect(screen.queryByText(/^Closes/)).not.toBeInTheDocument();
  });

  it('Apply Now hands over to the apply form', async () => {
    const onApply = vi.fn();
    vi.useRealTimers();
    render(<CareerDetailDrawer opening={OPENING} onClose={vi.fn()} onApply={onApply} />);
    await userEvent.click(screen.getByRole('button', { name: 'Apply Now' }));
    expect(onApply).toHaveBeenCalled();
  });
});
