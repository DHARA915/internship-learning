import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ColumnChooser, orderColumns } from '@/components/common/ColumnChooser/ColumnChooser';

const columns = [{ key: 'email', header: 'Email' }, { key: 'phone', header: 'Phone' }, { key: 'shift', header: 'Shift' }];

describe('ColumnChooser', () => {
  it('searches, counts, toggles and selects all', async () => {
    const onChange = vi.fn();
    const onReorder = vi.fn();
    render(<ColumnChooser columns={columns} visible={['email']} locked={{ key: 'employee', header: 'Employee' }} onChange={onChange} onReorder={onReorder} />);
    await userEvent.click(screen.getByRole('button', { name: 'Show or hide columns' }));

    expect(screen.getByText('2/4')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Columns list' });
    expect(within(list).getByRole('checkbox', { name: 'Employee (always shown)' })).toBeDisabled();

    await userEvent.type(screen.getByRole('textbox', { name: 'Search columns' }), 'ph');
    expect(within(list).queryByText('Email')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select All' }));
    expect(onChange).toHaveBeenLastCalledWith(['email', 'phone']);

    await userEvent.click(screen.getByRole('button', { name: 'Clear column search' }));
    // Clicking the name does nothing; only the checkbox shows / hides.
    const calls = onChange.mock.calls.length;
    await userEvent.click(within(list).getByText('Shift'));
    expect(onChange).toHaveBeenCalledTimes(calls);
    await userEvent.click(within(list).getByRole('checkbox', { name: 'Show Shift' }));
    expect(onChange).toHaveBeenLastCalledWith(['email', 'shift']);
    expect(onReorder).not.toHaveBeenCalled();
    // Drag order (dnd-kit) needs real layout: covered by the browser e2e.
  });

  it('orderColumns applies a saved order and keeps unknown keys at the end', () => {
    expect(orderColumns(columns, ['shift', 'email']).map((item) => item.key)).toEqual(['shift', 'email', 'phone']);
    expect(orderColumns(columns, [])).toBe(columns);
  });
});

describe('ColumnChooser: the Actions column', () => {
  it('lists Actions last, counts it, and shows or hides it like a column', async () => {
    const onActions = vi.fn();
    render(<ColumnChooser columns={columns} visible={['email']} locked={{ key: 'employee', header: 'Employee' }} onChange={vi.fn()} actions={{ shown: false, onChange: onActions }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Show or hide columns' }));
    expect(screen.getByText('2/5')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Columns list' });
    expect(within(list).getByRole('checkbox', { name: 'Show Actions' })).not.toBeChecked();
    await userEvent.click(within(list).getByRole('checkbox', { name: 'Show Actions' }));
    expect(onActions).toHaveBeenCalledWith(true);
  });

  it('has no Actions row when the table has no actions to choose', async () => {
    render(<ColumnChooser columns={columns} visible={['email']} onChange={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Show or hide columns' }));
    expect(screen.queryByRole('checkbox', { name: 'Show Actions' })).not.toBeInTheDocument();
  });
});
