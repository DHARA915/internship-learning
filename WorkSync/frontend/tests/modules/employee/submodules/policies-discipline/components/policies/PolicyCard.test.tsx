import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PolicyCard } from '@/modules/employee/submodules/policies-discipline/components/policies/PolicyCard';
import { audienceLabel } from '@/modules/employee/submodules/policies-discipline/components/policies/audienceLabel';

const policy = {
  id: 1, title: 'Leave Policy', body: '<p>Rules for leave</p>', is_visible_to_all: false, is_published: false, published_at: null, updated_at: '',
  employee_count: 3, department_count: 2, job_position_count: 0, attachment_count: 1,
};

describe('PolicyCard', () => {
  it('shows only View Policy to an employee', async () => {
    const onView = vi.fn();
    render(<PolicyCard policy={{ ...policy, is_published: true }} manage={false} onView={onView} />);
    expect(screen.getByText('Rules for leave')).toBeInTheDocument();
    expect(screen.queryByText('Draft')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit|Delete|Publish/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'View Policy' }));
    expect(onView).toHaveBeenCalled();
  });

  it('shows draft, audience and the allowed actions to HR', async () => {
    const onTogglePublish = vi.fn();
    render(<PolicyCard policy={policy} manage onView={vi.fn()} onEdit={vi.fn()} onTogglePublish={onTogglePublish} />);
    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(screen.getByText('2 departments · 3 employees')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Leave Policy' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Leave Policy' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
    expect(onTogglePublish).toHaveBeenCalled();
  });

  it('warns when nobody can see a policy', () => {
    expect(audienceLabel({ is_visible_to_all: true })).toBe('All employees');
    expect(audienceLabel({ is_visible_to_all: false, employee_count: 0, department_count: 0, job_position_count: 1 })).toBe('1 job position');
    render(<PolicyCard policy={{ ...policy, employee_count: 0, department_count: 0 }} manage onView={vi.fn()} />);
    expect(screen.getByText('No audience')).toBeInTheDocument();
  });
});
