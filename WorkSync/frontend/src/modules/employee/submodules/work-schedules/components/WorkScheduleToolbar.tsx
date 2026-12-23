import type { ReactNode } from 'react';
import { Archive, ArchiveRestore, Download, Filter as FilterIcon, Settings, SquarePlus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { FormField } from '@/components/common/form-field';
import { TOOLBAR_ROW, TOOLBAR_SEARCH } from '@/components/common/toolbarRow';

/** Actions menu entries; each one shows only when its handler is given. */
export interface WorkScheduleActions {
  selectedCount: number;
  onExport?: () => void;
  onArchive?: () => void;
  onUnarchive?: () => void;
  onDelete?: () => void;
}

interface Props {
  title: string;
  /** Shown next to the title. */
  titleExtra?: ReactNode;
  search?: string;
  onSearch?: (value: string) => void;
  filterCount: number;
  onFilter: () => void;
  actions: WorkScheduleActions;
  onCreate?: () => void;
}

/** The Actions menu of a work schedule list (export, archive, un-archive, delete): nothing shows while no action is allowed. */
export function WorkScheduleMenu({ actions }: { actions: WorkScheduleActions }) {
  if (!(actions.onExport || actions.onArchive || actions.onUnarchive || actions.onDelete)) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="outline"><Settings className="size-4" /> Actions</Button></DropdownMenuTrigger>
      <DropdownMenuContent>
        {actions.onExport && <DropdownMenuItem onSelect={actions.onExport}><Download className="size-4" /> Export</DropdownMenuItem>}
        {actions.onArchive && <DropdownMenuItem onSelect={actions.onArchive}><Archive className="size-4" /> Archive</DropdownMenuItem>}
        {actions.onUnarchive && <DropdownMenuItem onSelect={actions.onUnarchive}><ArchiveRestore className="size-4" /> Un-Archive</DropdownMenuItem>}
        {actions.onDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem tone="danger" onSelect={actions.onDelete}><Trash2 className="size-4" /> Delete</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Horilla Work Schedules list header: title, Search, Filter (with the applied count), Actions and Create. */
export function WorkScheduleToolbar({ title, titleExtra, search, onSearch, filterCount, onFilter, actions, onCreate }: Props) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-muted px-3 py-3 sm:px-4">
      <div className="flex flex-wrap items-center gap-2"><h2 className="text-[15px] font-semibold">{title}</h2>{titleExtra}</div>
      <div className={TOOLBAR_ROW}>
        {onSearch && <FormField type="search" name="search" className={TOOLBAR_SEARCH.field} inputClassName={TOOLBAR_SEARCH.input} value={search ?? ''} onChange={onSearch} />}
        <Button variant="outline" onClick={onFilter}>
          <FilterIcon className="size-4" /> Filter
          {filterCount > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{filterCount}</span>}
        </Button>
        <WorkScheduleMenu actions={actions} />
        {onCreate && <Button onClick={onCreate}><SquarePlus className="size-4" /> Create</Button>}
      </div>
    </div>
  );
}
