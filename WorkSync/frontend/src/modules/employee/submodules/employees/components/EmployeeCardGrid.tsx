import { memo } from 'react';
import { EllipsisVertical } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Avatar } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { EmployeeListItem, EmployeeRowHandlers } from '../types/employee.types';

interface Props extends EmployeeRowHandlers { rows: EmployeeListItem[]; selected: Set<number>; onToggle?: (id: number) => void }

/** Card view: avatar + status dot, "Name (Badge)", email, "Position - (Department)", kebab menu. */
export const EmployeeCardGrid = memo(function EmployeeCardGrid({ rows, selected, onToggle, ...h }: Props) {
  return (
    <div className="grid grid-cols-1 gap-4 p-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {rows.map((r) => {
        const meta = [r.job_position, r.department ? `(${r.department})` : null].filter(Boolean).join(' - ');
        const isSel = selected.has(r.id);
        return (
          <div key={r.id} role="link" tabIndex={0} onClick={() => h.onOpen(r)} onKeyDown={(e) => e.key === 'Enter' && h.onOpen(r)}
            className={cn('group relative flex cursor-pointer items-center gap-3 rounded-md border bg-card px-3.5 py-2 transition-colors',
              isSel ? 'border-primary bg-accent' : 'border-border hover:border-primary-line')}>
            {onToggle && <input type="checkbox" aria-label={`Select ${r.full_name}`} checked={isSel} onChange={() => onToggle(r.id)} onClick={(e) => e.stopPropagation()}
              className={cn('absolute top-1.5 left-1.5', isSel ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100')} />}
            <Avatar size="md" src={r.photo_url} status={r.is_active ? 'online' : 'offline'} alt={r.full_name} />
            <div className="min-w-0 flex-1 py-2">
              <h5 className="mb-1 truncate text-base font-medium text-foreground">{r.full_name}{r.badge_id ? ` (${r.badge_id})` : ''}</h5>
              <span className="block truncate text-xs text-text-meta">{r.email || '—'}</span>
              <span className="block truncate text-xs text-text-meta">{meta || '—'}</span>
            </div>
            <div className="self-start pt-1" onClick={(e) => e.stopPropagation()}>
              <DropdownMenu>
                <DropdownMenuTrigger aria-label={`Actions for ${r.full_name}`} className="grid h-7 w-6 place-items-center rounded hover:text-primary">
                  <EllipsisVertical className="size-[18px]" />
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onSelect={() => h.onOpen(r)}>View</DropdownMenuItem>
                  {h.onEdit && <DropdownMenuItem onSelect={() => h.onEdit?.(r)}>Edit</DropdownMenuItem>}
                  {h.onExport && <DropdownMenuItem onSelect={() => h.onExport?.(r)}>Export</DropdownMenuItem>}
                  {h.onToggleActive && <DropdownMenuItem onSelect={() => h.onToggleActive?.(r)}>{r.is_active ? 'Archive' : 'Un-archive'}</DropdownMenuItem>}
                  {h.onDelete && <DropdownMenuItem tone="danger" onSelect={() => h.onDelete?.(r)}>Delete</DropdownMenuItem>}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        );
      })}
    </div>
  );
});
