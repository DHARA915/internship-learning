import { memo } from 'react';
import { EllipsisVertical } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Avatar } from '@/components/ui/avatar';
import { FormField } from '@/components/common/form-field';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { EmployeeListRow, EmployeeRowHandlers } from '../types/employee.types';

interface Props extends EmployeeRowHandlers { rows: EmployeeListRow[]; selected: Set<number>; onToggle?: (id: number) => void }

/** Card view: avatar + status dot, "Name (Badge)", email, "Position - (Department)", kebab menu. */
export const EmployeeCardGrid = memo(function EmployeeCardGrid({ rows, selected, onToggle, ...rest }: Props) {
  return (
    <div className="grid grid-cols-1 gap-4 p-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {rows.map((row) => {
        const meta = [row.job_position, row.department ? `(${row.department})` : null].filter(Boolean).join(' - ');
        const isSel = selected.has(row.id);
        return (
          <div key={row.id} role="link" tabIndex={0} onClick={() => rest.onOpen(row)} onKeyDown={(event) => event.key === 'Enter' && rest.onOpen(row)}
            className={cn('group relative flex cursor-pointer items-center gap-3 rounded-md border bg-card px-3.5 py-2 transition-colors',
              isSel ? 'border-primary bg-accent' : 'border-border hover:border-primary-line')}>
            {onToggle && (
              <span className="absolute top-1.5 left-1.5" onClick={(event) => event.stopPropagation()}>
                <FormField type="checkbox" name="select-employee" aria-label={`Select ${row.full_name}`} value={isSel} onChange={() => onToggle(row.id)}
                  inputClassName={isSel ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'} />
              </span>
            )}
            <Avatar size="md" src={row.photo_url} status={row.is_active ? 'online' : 'offline'} alt={row.full_name} />
            <div className="min-w-0 flex-1 py-2">
              <h5 className="mb-1 truncate text-base font-medium text-foreground">{row.full_name}{row.badge_id ? ` (${row.badge_id})` : ''}</h5>
              <span className="block truncate text-xs text-text-meta">{row.email || '—'}</span>
              <span className="block truncate text-xs text-text-meta">{meta || '—'}</span>
            </div>
            <div className="self-start pt-1" onClick={(event) => event.stopPropagation()}>
              <DropdownMenu>
                <DropdownMenuTrigger aria-label={`Actions for ${row.full_name}`} className="grid h-7 w-6 place-items-center rounded hover:text-primary">
                  <EllipsisVertical className="size-[18px]" />
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onSelect={() => rest.onOpen(row)}>View</DropdownMenuItem>
                  {rest.onEdit && row.can.edit && <DropdownMenuItem onSelect={() => rest.onEdit?.(row)}>Edit</DropdownMenuItem>}
                  {rest.onExport && <DropdownMenuItem onSelect={() => rest.onExport?.(row)}>Export</DropdownMenuItem>}
                  {rest.onToggleActive && row.can.archive && <DropdownMenuItem onSelect={() => rest.onToggleActive?.(row)}>{row.is_active ? 'Archive' : 'Un-archive'}</DropdownMenuItem>}
                  {rest.onDelete && row.can.delete && <DropdownMenuItem tone="danger" onSelect={() => rest.onDelete?.(row)}>Delete</DropdownMenuItem>}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        );
      })}
    </div>
  );
});
