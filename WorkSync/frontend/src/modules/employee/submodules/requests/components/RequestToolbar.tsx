import type { ReactNode } from 'react';
import { Filter as FilterIcon, SquarePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SearchInput } from '@/components/common/SearchInput';
import { RequestBulkMenu, type RequestBulkActions } from './RequestBulkMenu';

interface Props {
  title: string;
  /** Shown next to the title (e.g. the user's own shift). */
  titleExtra?: ReactNode;
  search: string;
  onSearch: (value: string) => void;
  filterCount: number;
  onFilter: () => void;
  bulk: RequestBulkActions;
  onCreate?: () => void;
}

/** Header of the Documents request list (its table is grouped by employee, not a grid): title, Search, Filter (with the applied count), Actions and Create. */
export function RequestToolbar({ title, titleExtra, search, onSearch, filterCount, onFilter, bulk, onCreate }: Props) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-muted px-3 py-3 sm:px-4">
      <div className="flex flex-wrap items-center gap-2"><h2 className="text-[15px] font-semibold">{title}</h2>{titleExtra}</div>
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={onSearch} />
        <Button variant="outline" onClick={onFilter}>
          <FilterIcon className="size-4" /> Filter
          {filterCount > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{filterCount}</span>}
        </Button>
        <RequestBulkMenu bulk={bulk} />
        {onCreate && <Button onClick={onCreate}><SquarePlus className="size-4" /> Create</Button>}
      </div>
    </div>
  );
}
