import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfigFormDialog } from './ConfigFormDialog';
import type { ConfigField } from './configFields';

const FIELDS: ConfigField[] = [
  { name: 'name', label: 'Title', type: 'text', required: true },
  { name: 'auto', label: 'Auto check-out', type: 'checkbox' },
  { name: 'at', label: 'Check-out time', type: 'time', required: true, showIf: (v) => Boolean(v.auto) },
];

const open = (onSubmit = vi.fn(async () => undefined), onClose = vi.fn()) => {
  render(<ConfigFormDialog open title="Create Thing" fields={FIELDS} initialValues={{ name: '', auto: false, at: '' }}
    onSubmit={onSubmit} onClose={onClose} resetKey="new" />);
  return { onSubmit, onClose };
};

describe('ConfigFormDialog', () => {
  it('checks required fields before saving', async () => {
    const { onSubmit } = open();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Title is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows a field only when its condition holds, and checks it then', async () => {
    const { onSubmit } = open();
    expect(screen.queryByLabelText(/Check-out time/)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Title/), 'Night');
    await userEvent.click(screen.getByLabelText(/Auto check-out/));
    expect(screen.getByLabelText(/Check-out time/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Check-out time is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('saves and closes', async () => {
    const { onSubmit, onClose } = open();
    await userEvent.type(screen.getByLabelText(/Title/), 'Night');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith({ name: 'Night', auto: false, at: '' });
    expect(onClose).toHaveBeenCalled();
  });
});
