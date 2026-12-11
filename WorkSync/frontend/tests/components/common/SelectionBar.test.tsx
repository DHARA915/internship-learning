import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SelectionBar } from '@/components/common/SelectionBar';

describe('SelectionBar', () => {
  it('offers "Select (N)" when nothing is selected', async () => {
    const onSelectAll = vi.fn();
    render(<SelectionBar total={10} selected={0} onSelectAll={onSelectAll} onClear={vi.fn()}><button type="button">Delete</button></SelectionBar>);
    await userEvent.click(screen.getByRole('button', { name: 'Select (10)' }));
    expect(onSelectAll).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('shows the count, Unselect All and bulk actions once rows are selected', async () => {
    const onClear = vi.fn();
    render(<SelectionBar total={10} selected={3} onSelectAll={vi.fn()} onClear={onClear}><button type="button">Delete</button></SelectionBar>);
    expect(screen.getByText('selected').textContent).toContain('3');
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Unselect All' }));
    expect(onClear).toHaveBeenCalled();
  });

  it('disables "Select" when there is nothing to select', () => {
    render(<SelectionBar total={0} selected={0} onSelectAll={vi.fn()} onClear={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Select (0)' })).toBeDisabled();
  });
});
