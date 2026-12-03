import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ColumnChooser, orderColumns } from './ColumnChooser';

const columns = [{ key: 'email', header: 'Email' }, { key: 'phone', header: 'Phone' }, { key: 'shift', header: 'Shift' }];

describe('ColumnChooser', () => {
  it('searches, counts, selects all and reorders', async () => {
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
    fireEvent.keyDown(within(list).getByRole('listitem', { name: 'Email' }), { key: 'ArrowDown', altKey: true });
    expect(onReorder).toHaveBeenLastCalledWith(['phone', 'email', 'shift']);
  });

  it('orderColumns applies a saved order and keeps unknown keys at the end', () => {
    expect(orderColumns(columns, ['shift', 'email']).map((c) => c.key)).toEqual(['shift', 'email', 'phone']);
    expect(orderColumns(columns, [])).toBe(columns);
  });
});
