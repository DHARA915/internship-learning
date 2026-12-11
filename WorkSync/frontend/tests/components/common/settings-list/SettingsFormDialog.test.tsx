import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettingsFormDialog } from '@/components/common/settings-list/SettingsFormDialog';
import { ApiError } from '@/services/http/apiError';
import type { SettingsField } from '@/components/common/settings-list/settingsFields';

const FIELDS: SettingsField[] = [
  { name: 'name', label: 'Title', type: 'text', required: true },
  { name: 'auto', label: 'Auto check-out', type: 'checkbox' },
  { name: 'at', label: 'Check-out time', type: 'time', required: true, showIf: (settingsValues) => Boolean(settingsValues.auto) },
];

const open = (onSubmit = vi.fn(async () => undefined), onClose = vi.fn()) => {
  render(<SettingsFormDialog open title="Create Thing" fields={FIELDS} initialValues={{ name: '', auto: false, at: '' }}
    onSubmit={onSubmit} onClose={onClose} resetKey="new" />);
  return { onSubmit, onClose };
};

describe('SettingsFormDialog', () => {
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

  it('shows the server’s message under the field it names and stays open', async () => {
    const { onClose } = open(vi.fn(async () => { throw new ApiError('Could not save', 422, { name: 'This title is already used' }); }));
    await userEvent.type(screen.getByLabelText(/Title/), 'Night');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('This title is already used')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('a required message goes away as soon as the field is filled', async () => {
    open();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Title is required')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Title/), 'N');
    expect(screen.queryByText('Title is required')).not.toBeInTheDocument();
  });
});

describe('SettingsFormDialog steps and numbered dropdowns', () => {
  it('walks through the steps, checking each before Next', async () => {
    const onSubmit = vi.fn(async () => undefined);
    const fields: SettingsField[] = [
      { name: 'name', label: 'Label', type: 'text', required: true, step: 0 },
      { name: 'order', label: 'Order', type: 'number', step: 1 },
    ];
    render(<SettingsFormDialog open title="Create Field" fields={fields} steps={[{ title: 'Field', hint: 'a' }, { title: 'Order', hint: 'b' }]}
      initialValues={{ name: '', order: '0' }} onSubmit={onSubmit} onClose={vi.fn()} resetKey="new" />);
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(screen.getByText('Label is required')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Label/), 'Size');
    await userEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(screen.getByLabelText(/Order/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith({ name: 'Size', order: '0' });
  });

  it('shows the required dropdowns and adds more with the link', async () => {
    const fields: SettingsField[] = [{ name: 'steps', label: 'Shift', type: 'selects', required: true, min: 2, addLabel: 'Add more shift..',
      options: [{ value: '1', label: 'Morning' }, { value: '2', label: 'Night' }] }];
    const onSubmit = vi.fn(async () => undefined);
    render(<SettingsFormDialog open title="Create Rotating Shift" fields={fields} initialValues={{ steps: [] }} onSubmit={onSubmit} onClose={vi.fn()} resetKey="new" />);
    expect(screen.getByText('Shift 1')).toBeInTheDocument();
    expect(screen.getByText('Shift 2')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Choose at least 2 shifts')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add more shift..' }));
    expect(screen.getByRole('button', { name: 'Remove Shift 3' })).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
