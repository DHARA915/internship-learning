import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FormField } from '@/components/common/form-field';

function Harness({ placeholder, onChange }: { placeholder?: string; onChange?: (value: string) => void }) {
  const [text, setText] = useState('');
  return <FormField type="search" name="search" value={text} placeholder={placeholder} inputClassName="sm:w-64" onChange={(value) => { setText(value); onChange?.(value); }} />;
}

describe('FormField type="search" (the toolbar search box)', () => {
  it('is a search box named by its placeholder, "Search" by default', () => {
    render(<Harness />);
    expect(screen.getByRole('searchbox', { name: 'Search' })).toBeInTheDocument();
    render(<Harness placeholder="Search in FAQs..." />);
    expect(screen.getByRole('searchbox', { name: 'Search in FAQs...' })).toBeInTheDocument();
  });

  it('gives the typed text to onChange, shows Clear search once there is text, and clearing empties it', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByRole('searchbox'), 'abc');
    expect(onChange).toHaveBeenLastCalledWith('abc');
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('takes its size from inputClassName and is full width on a phone', () => {
    render(<Harness />);
    const box = screen.getByRole('searchbox').parentElement!;
    expect(box).toHaveClass('w-full', 'sm:w-64');
  });

  it('several search boxes on one page do not repeat an id', () => {
    render(<><Harness /><Harness /></>);
    for (const box of screen.getAllByRole('searchbox')) expect(box).not.toHaveAttribute('id');
  });
});
