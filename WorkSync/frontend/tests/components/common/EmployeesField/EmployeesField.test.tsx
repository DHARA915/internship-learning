import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EmployeesField } from '@/components/common/EmployeesField/EmployeesField';

vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useEmployeeLookups: () => ({ data: undefined }) }));

const employees = [
  { id: 1, name: 'Emily Carter', badge_id: 'EMP0001', photo_url: null, date_joining: '2024-01-10' },
  { id: 2, name: 'Daniel Nguyen', badge_id: 'EMP0002', photo_url: null, date_joining: '2025-06-01' },
  { id: 3, name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null, date_joining: '2026-02-01' },
];

function Harness({ disabled }: { disabled?: boolean }) {
  const [ids, setIds] = useState<string[]>([]);
  return <EmployeesField id="test-employees" required employees={employees} value={ids} onChange={setIds} disabled={disabled} />;
}

describe('EmployeesField (the way to choose several employees)', () => {
  it('has the Employees field with a Filter button next to it', () => {
    render(<Harness />);
    expect(screen.getByText('Employees')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Filter/ })).toBeInTheDocument();
  });

  it('Filter opens the picker; the ticked employees are added to the field and shown as an avatar stack', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: /Filter/ }));
    await userEvent.type(screen.getByLabelText('Name or Badge ID'), 'priya');
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Select Priya Raman'));
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByRole('button', { name: /Employees: Priya Raman/ })).toBeInTheDocument();
  });

  it('cannot be opened when disabled', () => {
    render(<Harness disabled />);
    expect(screen.getByRole('button', { name: /Filter/ })).toBeDisabled();
  });
});
