import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuickFilters } from '@/components/common/QuickFilters';

const items = [
  { key: 'leave_type_id', value: '1', label: 'Annual Leave', dot: 'bg-muted-foreground' },
  { key: 'leave_type_id', value: '2', label: 'Sick Leave', dot: 'bg-muted-foreground', text: 'text-blue-600' },
];

describe('QuickFilters', () => {
  it('shows one chip per item, pressed when its filter holds its value', () => {
    render(<QuickFilters items={items} values={{ leave_type_id: '2' }} onToggle={() => {}} />);
    expect(screen.getByRole('button', { name: 'Annual Leave' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Sick Leave' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('clicking a chip reports its key and value (the page decides to set or clear)', async () => {
    const onToggle = vi.fn();
    render(<QuickFilters items={items} values={{}} onToggle={onToggle} />);
    await userEvent.click(screen.getByRole('button', { name: 'Annual Leave' }));
    expect(onToggle).toHaveBeenCalledWith('leave_type_id', '1');
  });

  it('an active chip looks like every other active chip, an idle one keeps its own text colour', () => {
    render(<QuickFilters items={items} values={{ leave_type_id: '2' }} onToggle={() => {}} />);
    const active = screen.getByRole('button', { name: 'Sick Leave' }).classList;
    expect(active.contains('border-primary')).toBe(true);
    expect(active.contains('text-blue-600')).toBe(false);
    expect(screen.getByRole('button', { name: 'Annual Leave' }).classList.contains('border-primary')).toBe(false);
  });

  it('renders nothing without items', () => {
    const { container } = render(<QuickFilters items={[]} values={{}} onToggle={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
