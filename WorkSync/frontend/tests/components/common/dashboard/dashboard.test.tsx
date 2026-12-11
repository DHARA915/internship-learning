import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { FileText } from 'lucide-react';
import { DonutChart, GroupedStackChart, ListCard, StatCard, applyLayout, wideRowKeys } from '@/components/common/dashboard';

describe('dashboard building blocks', () => {
  it('StatCard shows label, number and hint, and links when given a target', () => {
    render(<MemoryRouter><StatCard label="Document Requests" value={14} hint="Not yet received" icon={FileText} to="/employee/requests" /></MemoryRouter>);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/employee/requests');
    expect(screen.getByText('Document Requests')).toBeInTheDocument();
    expect(screen.getByText('14')).toBeInTheDocument();
    expect(screen.getByText('Not yet received')).toBeInTheDocument();
  });

  it('DonutChart writes the total, lists the first legend pills and opens the rest from "+N more"', async () => {
    const data = [{ name: 'Office', value: 7 }, { name: 'Remote', value: 5 }, { name: 'Hybrid', value: 3 }, { name: 'Client', value: 2 }];
    render(<DonutChart data={data} legendLimit={2} />);
    expect(screen.getByText('17')).toBeInTheDocument();
    expect(screen.getByText('Office')).toBeInTheDocument();
    expect(screen.queryByText('Hybrid')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '+2 more' }));
    expect(screen.getByText('Hybrid')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show less' }));
    expect(screen.queryByText('Hybrid')).not.toBeInTheDocument();
  });

  it('DonutChart with nothing to draw says so', () => {
    render(<DonutChart data={[]} emptyText="No employees" />);
    expect(screen.getByText('No employees')).toBeInTheDocument();
  });

  it('ListCard shows its count and "View all", or the empty message', () => {
    const { rerender } = render(<MemoryRouter><ListCard title="New Employees" count={3} to="/x" isEmpty empty="No new joiners" /></MemoryRouter>);
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View all' })).toHaveAttribute('href', '/x');
    expect(screen.getByText('No new joiners')).toBeInTheDocument();
    rerender(<MemoryRouter><ListCard title="New Employees"><li>Row</li></ListCard></MemoryRouter>);
    expect(screen.getByText('Row')).toBeInTheDocument();
  });

  it('applyLayout orders widgets, appends new ones and hides the chosen', () => {
    const widgets = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];
    expect(applyLayout(widgets, undefined).visible.map((visible) => visible.key)).toEqual(['a', 'b', 'c']);
    expect(applyLayout(widgets, { order: ['c', 'a'], hidden: ['a'] }).visible.map((visible) => visible.key)).toEqual(['c', 'b']);
    expect(applyLayout(widgets, { order: ['c', 'a'], hidden: [] }).ordered.map((ordered) => ordered.key)).toEqual(['c', 'a', 'b']);
  });

  it('GroupedStackChart names each group in a legend and opens the rest from "+N Departments"', async () => {
    const groups = ['Engineering', 'Sales', 'Finance', 'Operations'].map((name) => ({ name, segments: [{ name: 'Lead', value: 2 }, { name: 'Analyst', value: 1 }] }));
    render(<GroupedStackChart groups={groups} legendLimit={2} moreLabel={(count) => `+${count} Departments`} />);
    expect(screen.getByText('Engineering')).toBeInTheDocument();
    expect(screen.queryByText('Finance')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '+2 Departments' }));
    expect(screen.getByText('Finance')).toBeInTheDocument();
  });

  it('wideRowKeys gives a wide widget a full row only when it starts one', () => {
    const items = (...keys: string[]) => keys.map((key) => ({ key }));
    const wide = new Set(['w']);
    expect([...wideRowKeys(items('a', 'b', 'w'), wide)]).toEqual(['w']);
    expect([...wideRowKeys(items('a', 'w', 'b'), wide)]).toEqual([]);
    expect([...wideRowKeys(items('w', 'a', 'b'), wide)]).toEqual(['w']);
    expect([...wideRowKeys(items('a', 'w', 'w'), new Set(['w']))]).toEqual(['w']);
  });

  it('GroupedStackChart ignores groups with nothing in them, and says so when all are empty', () => {
    render(<GroupedStackChart groups={[{ name: 'Empty', segments: [{ name: 'Lead', value: 0 }] }]} emptyText="No employees to show" />);
    expect(screen.getByText('No employees to show')).toBeInTheDocument();
  });
});
