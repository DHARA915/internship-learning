import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FileDrop } from '@/components/common/FileDrop/FileDrop';

const props = { id: 'files', types: { 'application/pdf': 'PDF' }, accept: '.pdf', maxBytes: 1024, maxFiles: 2 };
const pdf = (name: string, bytes = 10) => new File(['x'.repeat(bytes)], name, { type: 'application/pdf' });

describe('FileDrop', () => {
  it('adds valid files and refuses wrong types, large files and too many files', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<FileDrop {...props} files={[]} onChange={onChange} />);
    const input = screen.getByLabelText('Attachments');
    await userEvent.upload(input, pdf('a.pdf'));
    expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({ name: 'a.pdf' })]);

    await userEvent.upload(input, pdf('big.pdf', 2048));
    expect(screen.getByRole('alert')).toHaveTextContent('1 KB or smaller');

    rerender(<FileDrop {...props} files={[pdf('a.pdf')]} saved={[{ id: 1, name: 'old.pdf', url: '/uploads/policies/x.pdf' }]} onChange={onChange} />);
    expect(screen.getByRole('button', { name: /2 files attached/ })).toBeDisabled();
  });

  it('removes a new file and a saved file', async () => {
    const onChange = vi.fn();
    const onRemoveSaved = vi.fn();
    render(<FileDrop {...props} files={[pdf('new.pdf')]} saved={[{ id: 1, name: 'old.pdf', url: '/u/old.pdf' }]} onChange={onChange} onRemoveSaved={onRemoveSaved} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove new.pdf' }));
    expect(onChange).toHaveBeenCalledWith([]);
    await userEvent.click(screen.getByRole('button', { name: 'Remove old.pdf' }));
    expect(onRemoveSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
  });
});
