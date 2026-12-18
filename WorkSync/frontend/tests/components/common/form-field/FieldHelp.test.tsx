import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FormField } from '@/components/common/form-field';

describe('field help icon', () => {
  it('shows what the field means on hover and does not send the person into the input when clicked', async () => {
    render(<FormField type="text" id="wage" name="wage" label="Annual CTC" help="The yearly cost to company." value="" onChange={vi.fn()} />);
    const icon = screen.getByRole('img', { name: 'The yearly cost to company.' });
    await userEvent.hover(icon);
    expect(icon).toHaveTextContent('The yearly cost to company.');
    await userEvent.click(icon);
    expect(screen.getByRole('textbox')).not.toHaveFocus();
  });
});

describe('dropdown arrow', () => {
  it('a dropdown ends with a down arrow, next to the clear button when something is chosen', () => {
    const { container } = render(<FormField type="select" id="shift" name="shift" label="Shift" value="1" onChange={vi.fn()} options={[{ value: '1', label: 'Morning' }]} />);
    expect(container.querySelector('svg.lucide-chevron-down')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear selection' })).toBeInTheDocument();
  });
});
