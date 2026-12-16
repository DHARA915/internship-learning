import { describe, expect, it, vi } from 'vitest';
import { render as rtlRender, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { SettingsListPanel } from '@/components/common/settings-list/SettingsListPanel';

/** The panel reads the signed-in user's saved columns through React Query. */
const wrap = (reactElement: ReactElement) => <QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>;
const render = (reactElement: ReactElement) => { const renderResult = rtlRender(wrap(reactElement)); return { ...renderResult, rerender: (next: ReactElement) => renderResult.rerender(wrap(next)) }; };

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
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete this job position? This cannot be undone.');
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith([1]);
  });

  it('uses the given plural for bulk delete', async () => {
    render(<SettingsListPanel {...base} noun="Company" plural="companies" can={all} onDelete={vi.fn(async () => undefined)} />);
    await userEvent.click(screen.getByRole('button', { name: 'Select (2)' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete these 2 companies? This cannot be undone.');
  });

  it('hides Create, Select, Edit and Delete without permission', () => {
    render(<SettingsListPanel {...base} can={{ create: false, edit: false, delete: false }} onDelete={vi.fn()} />);
    expect(screen.getByText('Engineer')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create|Select|Edit|Delete/ })).not.toBeInTheDocument();
  });

  it('shows groups as a one-column list with groupStyle="list"', () => {
    render(<SettingsListPanel {...base} look="card" groupStyle="list" groupBy={(row) => ({ key: row.dept, label: row.dept })} can={all} onDelete={vi.fn()} />);
    expect(screen.getByRole('table', { name: 'Job Position list' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Select/ })).not.toBeInTheDocument();
  });

  it('opens a row details, moves with ‹ ›, and hides Edit / Delete without permission', async () => {
    const details = { title: (row: typeof rows[number]) => row.name, subtitle: (row: typeof rows[number]) => row.dept, fields: (row: typeof rows[number]) => [['Department', row.dept]] as [string, string][] };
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

  it('with deleteUsage, shows the dependency breakdown and only deletes once every acknowledgement is ticked', async () => {
    const onDelete = vi.fn(async () => undefined);
    const deleteUsage = vi.fn(async () => ({ record_label: 'Engineer', blocked: [], related: [{ key: 'faqs', label: 'FAQs', count: 2, items: [{ label: 'How?' }, { label: 'Why?' }] }] }));
    render(<SettingsListPanel {...base} can={all} onDelete={onDelete} deleteUsage={deleteUsage} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Engineer' }));
    expect(deleteUsage).toHaveBeenCalledWith([1]);
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Engineer');
    expect(dialog).toHaveTextContent('FAQs : 2');
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    expect(deleteButton).toBeEnabled();
    await userEvent.click(deleteButton);
    expect(onDelete).toHaveBeenCalledWith([1]);
  });

  describe('pagination', () => {
    const many = Array.from({ length: 25 }, (_, index) => ({ id: index + 1, name: `Position ${String(index + 1).padStart(2, '0')}`, dept: 'Tech' }));

    it('has no footer while the list fits the smallest page size', () => {
      render(<SettingsListPanel {...base} can={all} onDelete={vi.fn()} />);
      expect(screen.queryByRole('button', { name: 'Next page' })).not.toBeInTheDocument();
    });

    it('shows ten rows at a time with page controls once the list is longer', async () => {
      render(<SettingsListPanel {...base} rows={many} can={all} onDelete={vi.fn()} />);
      expect(screen.getByText('Position 10')).toBeInTheDocument();
      expect(screen.queryByText('Position 11')).not.toBeInTheDocument();
      expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
      expect(screen.getByText('Position 11')).toBeInTheDocument();
      expect(screen.queryByText('Position 10')).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Last page' }));
      expect(screen.getByText('Position 25')).toBeInTheDocument();
      expect(screen.getByText('Page 3 of 3')).toBeInTheDocument();
    });

    it('goes back to page 1 when the search changes', async () => {
      const { rerender } = render(<SettingsListPanel {...base} rows={many} can={all} onDelete={vi.fn()} />);
      await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
      expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
      rerender(<SettingsListPanel {...base} rows={many} search="Position" can={all} onDelete={vi.fn()} />);
      expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    });

    it('does not cut a grouped list into pages (a group would be split)', () => {
      render(<SettingsListPanel {...base} rows={many} groupBy={(row) => ({ key: row.dept, label: row.dept })} can={all} onDelete={vi.fn()} />);
      expect(screen.queryByRole('button', { name: 'Next page' })).not.toBeInTheDocument();
    });
  });
});
