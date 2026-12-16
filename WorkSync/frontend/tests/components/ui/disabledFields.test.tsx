import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Textarea } from '@/components/ui/textarea';
import { MultiCombobox } from '@/components/ui/multi-combobox';

describe('disabled fields', () => {
  it('a disabled textarea shows the not-allowed cursor and is dimmed, like a disabled input', () => {
    render(<Textarea aria-label="Note" disabled />);
    const note = screen.getByLabelText('Note');
    expect(note).toBeDisabled();
    expect(note).toHaveClass('disabled:cursor-not-allowed', 'disabled:opacity-60');
  });

  it('a disabled multi select cannot be typed in or edited, and shows the not-allowed cursor', () => {
    render(<MultiCombobox aria-label="Panel" disabled value={['1']} onChange={() => undefined} options={[{ value: '1', label: 'Daniel' }, { value: '2', label: 'Olivia' }]} />);
    expect(screen.getByRole('combobox', { name: 'Panel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove Daniel' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Panel' }).parentElement).toHaveClass('cursor-not-allowed');
  });

  it('an enabled multi select keeps the text cursor', () => {
    render(<MultiCombobox aria-label="Panel" value={[]} onChange={() => undefined} options={[]} />);
    expect(screen.getByRole('combobox', { name: 'Panel' }).parentElement).toHaveClass('cursor-text');
  });
});
