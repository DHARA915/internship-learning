import { memo } from 'react';
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, ArrowUpDown, Download, Eye, SquarePen, Trash2 } from 'lucide-react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { formatDate } from '@/utils/date';
import { Avatar } from '@/components/ui/avatar';
import type { EmployeeListItem, EmployeeSortKey } from '../types/employee.types';
import type { EmployeeColumn } from '../constants/columns';

const th = 'sticky top-0 z-[2] h-[42px] rounded-sm border border-line-cell bg-surface-cell px-1.5 text-left text-base font-medium whitespace-nowrap text-foreground';
const td = 'h-10 max-w-[260px] truncate rounded-sm border border-line-cell bg-surface-cell px-1.5 text-base text-text-soft group-hover:border-primary-line';
const rowBtn = cva('grid size-7 shrink-0 place-items-center rounded-md transition-colors', {
  variants: { tone: { light: 'bg-surface-icon text-text-icon hover:bg-accent hover:text-primary', danger: 'bg-destructive text-white hover:opacity-90' } },
});

export interface EmployeeRowHandlers {
  onOpen: (e: EmployeeListItem) => void;
  onEdit: (e: EmployeeListItem) => void;
  onExport: (e: EmployeeListItem) => void;
  onToggleActive: (e: EmployeeListItem) => void;
  onDelete: (e: EmployeeListItem) => void;
}

interface Props extends EmployeeRowHandlers {
  rows: EmployeeListItem[];
  columns: EmployeeColumn[];
  sort: EmployeeSortKey;
  order: 'asc' | 'desc';
  onSort: (key: EmployeeSortKey) => void;
  selected: Set<number>;
  onToggle: (id: number) => void;
  onTogglePage: () => void;
  columnChooser: React.ReactNode;
}

function SortHead({ label, active, order }: { label: string; active: boolean; order: 'asc' | 'desc' }) {
  const Icon = !active ? ArrowUpDown : order === 'asc' ? ArrowUp : ArrowDown;
  return <span className="flex items-center gap-1.5 py-1.5"><Icon className="size-[15px] text-primary" />{label}</span>;
}

/** Horilla data grid: separated bordered cells, pinned checkbox / Employee / Actions columns. */
export const EmployeeTable = memo(function EmployeeTable(p: Props) {
  const allOnPage = p.rows.length > 0 && p.rows.every((r) => p.selected.has(r.id));
  const someOnPage = !allOnPage && p.rows.some((r) => p.selected.has(r.id));
  return (
    <div className="max-h-[calc(100dvh-300px)] min-h-[200px] overflow-auto">
      <table className="w-full border-separate border-spacing-[2px]">
        <thead>
          <tr>
            <th className={cn(th, 'left-0 z-[3] w-8 min-w-8 px-0 text-center')}>
              <input type="checkbox" aria-label="Select all on this page" checked={allOnPage} onChange={p.onTogglePage}
                ref={(el) => { if (el) el.indeterminate = someOnPage; }} />
            </th>
            <th className={cn(th, 'left-9 z-[3] min-w-[200px] cursor-pointer')} onClick={() => p.onSort('full_name')}
              aria-sort={p.sort === 'full_name' ? (p.order === 'asc' ? 'ascending' : 'descending') : undefined}>
              <SortHead label="Employee" active={p.sort === 'full_name'} order={p.order} />
            </th>
            {p.columns.map((c) => (
              <th key={c.key} className={cn(th, c.sort && 'cursor-pointer')} style={{ minWidth: c.width }} onClick={() => c.sort && p.onSort(c.sort)}
                aria-sort={c.sort && p.sort === c.sort ? (p.order === 'asc' ? 'ascending' : 'descending') : undefined}>
                {c.sort ? <SortHead label={c.label} active={p.sort === c.sort} order={p.order} /> : c.label}
              </th>
            ))}
            <th className={cn(th, 'right-0 z-[3] w-[185px] min-w-[185px]')}>
              <div className="flex items-center justify-between pl-2"><span className="flex-1 text-center">Actions</span>{p.columnChooser}</div>
            </th>
          </tr>
        </thead>
        <tbody>
          {p.rows.map((r) => (
            <tr key={r.id} className="group cursor-pointer" onClick={() => p.onOpen(r)}>
              <td className={cn(td, 'sticky left-0 z-[1] w-8 min-w-8 px-0 text-center')} onClick={(e) => e.stopPropagation()}>
                <input type="checkbox" aria-label={`Select ${r.full_name}`} checked={p.selected.has(r.id)} onChange={() => p.onToggle(r.id)} />
              </td>
              <td className={cn(td, 'sticky left-9 z-[1] min-w-[200px]')} title={`${r.full_name}${r.badge_id ? ` (${r.badge_id})` : ''}`}>
                <span className="flex items-center gap-2">
                  <Avatar size="xs" src={r.photo_url} alt={r.full_name} />
                  <span className={cn('truncate', !r.is_active && 'line-through opacity-60')}>{r.full_name}{r.badge_id ? ` (${r.badge_id})` : ''}</span>
                </span>
              </td>
              {p.columns.map((c) => {
                const v = c.date ? formatDate(r[c.key] as string | null) : (r[c.key] as string | null);
                return <td key={c.key} className={td} style={{ minWidth: c.width }} title={v ?? undefined}>{v || 'None'}</td>;
              })}
              <td className={cn(td, 'sticky right-0 z-[1] w-[185px] max-w-none')} onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-center gap-1">
                  <button type="button" title="Export" aria-label={`Export ${r.full_name}`} className={rowBtn({ tone: 'light' })} onClick={() => p.onExport(r)}><Download className="size-4" /></button>
                  <button type="button" title="View" aria-label={`View ${r.full_name}`} className={rowBtn({ tone: 'light' })} onClick={() => p.onOpen(r)}><Eye className="size-4" /></button>
                  <button type="button" title={r.is_active ? 'Archive' : 'Un-archive'} aria-label={`${r.is_active ? 'Archive' : 'Un-archive'} ${r.full_name}`}
                    className={rowBtn({ tone: 'danger' })} onClick={() => p.onToggleActive(r)}>
                    {r.is_active ? <Archive className="size-4" /> : <ArchiveRestore className="size-4" />}
                  </button>
                  <button type="button" title="Edit" aria-label={`Edit ${r.full_name}`} className={rowBtn({ tone: 'light' })} onClick={() => p.onEdit(r)}><SquarePen className="size-4" /></button>
                  <button type="button" title="Delete" aria-label={`Delete ${r.full_name}`} className={rowBtn({ tone: 'danger' })} onClick={() => p.onDelete(r)}><Trash2 className="size-4" /></button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
