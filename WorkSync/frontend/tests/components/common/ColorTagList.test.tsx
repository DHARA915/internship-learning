import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ColorTagList } from '@/components/common/ColorTagList';

// Radix positions the tooltip with ResizeObserver, which jsdom lacks.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const tag = (name: string) => ({ name, color: '#806d8d' });

describe('ColorTagList', () => {
  it('shows every tag when there are only two', () => {
    render(<ColorTagList tags={[tag('Leave'), tag('Request')]} />);
    expect(screen.getByText('Leave')).toBeInTheDocument();
    expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();
  });

  it('shows two tags and +n, and all of them on focus', async () => {
    render(<ColorTagList tags={[tag('Payroll'), tag('Tax'), tag('Allowance'), tag('Deduction')]} />);
    expect(screen.getByText('+2')).toBeInTheDocument();
    expect(screen.queryByText('Allowance')).not.toBeInTheDocument();
    await userEvent.tab();
    expect(await screen.findByText('All tags (4)')).toBeInTheDocument();
  });
});
