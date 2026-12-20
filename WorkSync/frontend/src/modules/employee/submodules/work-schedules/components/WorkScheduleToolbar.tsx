import type { ReactNode } from 'react';
import { Filter as FilterIcon, SquarePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BulkActionsMenu, type BulkAction } from '@/components/common/BulkActionsMenu';
import { FormField } from '@/components/common/form-field';

interface Props {
  title: string;
  /** Shown next to the title. */
  titleExtra?: ReactNode;
  search?: string;
  onSearch?: (value: string) => void;
  filterCount: number;
  onFilter: () => void;
  /** The Actions menu entries (a `false` is an action the person may not use). */
  actions: (BulkAction | false)[];
  onCreate?: () => void;
}

/** Horilla Work Schedules list header: title, Search, Filter (with the applied count), Actions and Create. */
export function WorkScheduleToolbar({ title, titleExtra, search, onSearch, filterCount, onFilter, actions, onCreate }: Props) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-muted px-3 py-3 sm:px-4">
      <div className="flex flex-wrap items-center gap-2"><h2 className="text-[15px] font-semibold">{title}</h2>{titleExtra}</div>
      <div className="flex flex-wrap items-center gap-2">
        {onSearch && <FormField type="search" name="search" value={search ?? ''} onChange={onSearch} />}
        <Button variant="outline" onClick={onFilter}>
          <FilterIcon className="size-4" /> Filter
          {filterCount > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{filterCount}</span>}
        </Button>
        <BulkActionsMenu actions={actions} />
        {onCreate && <Button onClick={onCreate}><SquarePlus className="size-4" /> Create</Button>}
      </div>
    </div>
  );
}
