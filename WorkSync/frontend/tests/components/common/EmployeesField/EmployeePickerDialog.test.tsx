import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EmployeePickerDialog } from '@/components/common/EmployeesField/EmployeePickerDialog';

vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useEmployeeLookups: () => ({ data: undefined }) }));

const people = [
  { id: 1, name: 'Emily Carter', badge_id: 'EMP0001', photo_url: null, date_joining: '2024-01-10' },
  { id: 2, name: 'Daniel Nguyen', badge_id: 'EMP0002', photo_url: null, date_joining: '2025-06-01' },
  { id: 3, name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null, date_joining: '2026-02-01' },
];

describe('EmployeePickerDialog', () => {
  it('starts from the chosen ids, filters by name or badge, and adds the ticked employees', async () => {
    const onAdd = vi.fn();
    render(<EmployeePickerDialog open onOpenChange={() => {}} employees={people} value={[2]} onAdd={onAdd} />);
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    expect(screen.getByText('selected').textContent).toBe('1 selected');
    expect(screen.getByLabelText('Select Daniel Nguyen')).toBeChecked();

    await userEvent.type(screen.getByLabelText('Name or Badge ID'), 'emp0003');
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Priya Raman (EMP0003)'));
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onAdd).toHaveBeenCalledWith([2, 3]);
  });

  it('select all ticks only the employees shown', async () => {
    const onAdd = vi.fn();
    render(<EmployeePickerDialog open onOpenChange={() => {}} employees={people} value={[]} onAdd={onAdd} />);
    await userEvent.type(screen.getByLabelText('Name or Badge ID'), 'an');
    await userEvent.click(screen.getByLabelText('Select all shown'));
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onAdd).toHaveBeenCalledWith([2, 3]);
  });
});
