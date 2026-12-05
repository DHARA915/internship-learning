import { describe, expect, it, vi } from 'vitest';
import { render as rtlRender, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { SettingsListPanel } from './SettingsListPanel';

/** The panel reads the signed-in user's saved columns through React Query. */
const wrap = (ui: ReactElement) => <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>;
const render = (ui: ReactElement) => { const r = rtlRender(wrap(ui)); return { ...r, rerender: (next: ReactElement) => r.rerender(wrap(next)) }; };

const rows = [{ id: 1, name: 'Engineer', dept: 'Tech' }, { id: 2, name: 'Recruiter', dept: 'HR' }];
const base = {
  title: 'Job Positions', noun: 'Job Position', description: 'Positions per department.', rows, loading: false,
  search: '', onSearch: vi.fn(), order: 'asc' as const, onToggleOrder: vi.fn(),
  primaryColumn: { key: 'name', header: 'Job Position', sortKey: 'name' }, onCreate: vi.fn(), onEdit: vi.fn(), deleting: false,
};
const all = { create: true, edit: true, delete: true };

describe('SettingsListPanel', () => {
  it('asks before deleting, then deletes the row', async () => {
    const onDelete = vi.fn(async () => undefined);
    render(<SettingsListPanel {...base} can={all} onDelete={onDelete} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Engineer' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete this job position?');
    await userEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(onDelete).toHaveBeenCalledWith([1]);
  });

  it('uses the given plural for bulk delete', async () => {
    render(<SettingsListPanel {...base} noun="Company" plural="companies" can={all} onDelete={vi.fn(async () => undefined)} />);
    await userEvent.click(screen.getByRole('button', { name: 'Select (2)' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete these 2 companies?');
  });

  it('hides Create, Select, Edit and Delete without permission', () => {
    render(<SettingsListPanel {...base} can={{ create: false, edit: false, delete: false }} onDelete={vi.fn()} />);
    expect(screen.getByText('Engineer')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create|Select|Edit|Delete/ })).not.toBeInTheDocument();
  });

  it('shows groups as a one-column list with groupStyle="list"', () => {
    render(<SettingsListPanel {...base} look="card" groupStyle="list" groupBy={(r) => ({ key: r.dept, label: r.dept })} can={all} onDelete={vi.fn()} />);
    expect(screen.getByRole('table', { name: 'Job Position list' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Select/ })).not.toBeInTheDocument();
  });

  it('opens a row details, moves with ‹ ›, and hides Edit / Delete without permission', async () => {
    const details = { title: (r: typeof rows[number]) => r.name, subtitle: (r: typeof rows[number]) => r.dept, fields: (r: typeof rows[number]) => [['Department', r.dept]] as [string, string][] };
    const onEdit = vi.fn();
    const { rerender } = render(<SettingsListPanel {...base} onEdit={onEdit} details={details} can={all} onDelete={vi.fn()} />);
    await userEvent.click(screen.getByText('Engineer'));
    const dialog = screen.getByRole('dialog', { name: 'Details' });
    expect(dialog).toHaveTextContent('Department :Tech');
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Recruiter');
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledWith(rows[1]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(<SettingsListPanel {...base} details={details} can={{ create: false, edit: false, delete: false }} onDelete={vi.fn()} />);
    await userEvent.click(screen.getByText('Engineer'));
    expect(screen.getByRole('dialog', { name: 'Details' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Delete)$/ })).not.toBeInTheDocument();
  });
});
