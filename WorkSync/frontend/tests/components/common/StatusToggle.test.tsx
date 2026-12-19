import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { StatusToggle } from '@/components/common/StatusToggle';
import { statusToggleColumn } from '@/components/common/statusToggleColumn';

describe('StatusToggle', () => {
  it('someone who may edit gets a switch named after the row, and a click asks for the opposite state', async () => {
    const onChange = vi.fn();
    render(<StatusToggle active name="House Rent Allowance" canEdit onChange={onChange} />);
    const toggle = screen.getByRole('switch', { name: 'Make inactive House Rent Allowance' });
    expect(toggle).toBeChecked();
    expect(screen.getByText('Active')).toBeInTheDocument();
    await userEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('an inactive row offers to make it active', async () => {
    const onChange = vi.fn();
    render(<StatusToggle active={false} name="Bonus" canEdit onChange={onChange} />);
    await userEvent.click(screen.getByRole('switch', { name: 'Make active Bonus' }));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(screen.getByText('Inactive')).toBeInTheDocument();
  });

  it('a viewer only sees the badge, with no switch', () => {
    render(<StatusToggle active name="Bonus" canEdit={false} onChange={vi.fn()} />);
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('is disabled while a change is saving, and a click on it does not reach the row', async () => {
    const onRowClick = vi.fn();
    const { rerender } = render(<div onClick={onRowClick}><StatusToggle active name="Bonus" canEdit onChange={vi.fn()} /></div>);
    await userEvent.click(screen.getByRole('switch'));
    expect(onRowClick).not.toHaveBeenCalled();
    rerender(<div onClick={onRowClick}><StatusToggle active name="Bonus" canEdit busy onChange={vi.fn()} /></div>);
    expect(screen.getByRole('switch')).toBeDisabled();
  });
});

describe('statusToggleColumn', () => {
  it('shows plain text for the details window and the toggle in the cell', () => {
    const column = statusToggleColumn<{ is_active: boolean; name: string }>({ canEdit: true, nameOf: (row) => row.name, onChange: vi.fn() });
    expect(column.header).toBe('Status');
    expect(column.text?.({ is_active: false, name: 'A' })).toBe('Inactive');
    render(<>{column.cell?.({ is_active: true, name: 'Bonus' })}</>);
    expect(screen.getByRole('switch', { name: 'Make inactive Bonus' })).toBeInTheDocument();
  });
});
