import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GroupedList } from '@/components/common/GroupedList';

const items = [
  { id: 1, name: 'Recruiter', dept: 'Human Resources' },
  { id: 2, name: 'Backend Engineer', dept: 'Engineering' },
  { id: 3, name: 'Frontend Engineer', dept: 'Engineering' },
];
const props = { items, groupBy: (input: (typeof items)[number]) => ({ key: input.dept, label: input.dept }), itemLabel: (input: (typeof items)[number]) => input.name, header: 'Job Position' };

describe('GroupedList', () => {
  it('groups items by label with counts and opens only the first group', () => {
    render(<GroupedList {...props} />);
    const groups = screen.getAllByRole('button', { expanded: true }).concat(screen.getAllByRole('button', { expanded: false }));
    expect(groups.map((group) => group.textContent)).toEqual(['2Engineering', '1Human Resources']);
    expect(screen.getByText('Backend Engineer')).toBeInTheDocument();
    expect(screen.queryByText('Recruiter')).not.toBeInTheDocument();
  });

  it('toggles a group and can show every group', async () => {
    const { rerender } = render(<GroupedList {...props} />);
    await userEvent.click(screen.getByRole('button', { name: /Human Resources/ }));
    expect(screen.getByText('Recruiter')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Engineering/ }));
    expect(screen.queryByText('Backend Engineer')).not.toBeInTheDocument();
    rerender(<GroupedList {...props} expandAll />);
    expect(screen.getByText('Backend Engineer')).toBeInTheDocument();
  });

  it('renders actions only when given', () => {
    render(<GroupedList {...props} actions={(input) => <button type="button">Edit {input.name}</button>} />);
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Backend Engineer' })).toBeInTheDocument();
  });
});
