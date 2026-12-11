import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FilterDrawer } from '@/components/common/FilterDrawer/FilterDrawer';
import type { FilterSection } from '@/components/common/FilterDrawer/types';

const sections: FilterSection[] = [{
  title: 'Work Info', defaultOpen: true,
  fields: [
    { key: 'employee_id', label: 'Employee', type: 'select', options: [{ value: '9', label: 'Hannah Kim' }] },
    { key: 'shift_id', label: 'Shift', type: 'select', options: [{ value: '1', label: 'Morning' }, { value: '2', label: 'Night' }] },
  ],
}];

describe('filter drawer: a field with a single possible value', () => {
  it('shows it as the selected value, with no dropdown, while a field with several values keeps its dropdown', () => {
    render(<FilterDrawer open onOpenChange={vi.fn()} title="Filter" sections={sections} values={{}} onApply={vi.fn()} />);
    expect(screen.getByLabelText('Employee: Hannah Kim')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Employee/ })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Shift/ })).toBeInTheDocument();
  });
});
