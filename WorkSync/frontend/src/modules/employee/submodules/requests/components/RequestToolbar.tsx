import type { ReactNode } from 'react';
import { Download, Filter as FilterIcon, Settings, SquareCheck, SquarePlus, SquareX, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { SearchInput } from '@/components/common/SearchInput';

/** Actions menu entries; each one shows only when its handler is given. */
export interface RequestBulkActions {
  selectedCount: number;
  onExport?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  onDelete?: () => void;
  /** Menu entry names, when a tab words them differently (e.g. Horilla's "Bulk Approve Requests"). */
  labels?: { approve?: string; reject?: string; delete?: string };
}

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

/** Horilla request list header: title, Search, Filter (with the applied count), Actions and Create. */
export function RequestToolbar({ title, titleExtra, search, onSearch, filterCount, onFilter, bulk, onCreate }: Props) {
  const menu = bulk.onExport || bulk.onApprove || bulk.onReject || bulk.onDelete;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-muted px-3 py-3 sm:px-4">
      <div className="flex flex-wrap items-center gap-2"><h2 className="text-[15px] font-semibold">{title}</h2>{titleExtra}</div>
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={onSearch} />
        <Button variant="outline" onClick={onFilter}>
          <FilterIcon className="size-4" /> Filter
          {filterCount > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{filterCount}</span>}
        </Button>
        {menu && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="outline"><Settings className="size-4" /> Actions</Button></DropdownMenuTrigger>
            <DropdownMenuContent>
              {bulk.onExport && <DropdownMenuItem onSelect={bulk.onExport}><Download className="size-4" /> {bulk.selectedCount ? `Export (${bulk.selectedCount})` : 'Export'}</DropdownMenuItem>}
              {bulk.onApprove && <DropdownMenuItem onSelect={bulk.onApprove}><SquareCheck className="size-4" /> {bulk.labels?.approve ?? 'Approve Requests'}</DropdownMenuItem>}
              {bulk.onReject && <DropdownMenuItem onSelect={bulk.onReject}><SquareX className="size-4" /> {bulk.labels?.reject ?? 'Reject Requests'}</DropdownMenuItem>}
              {bulk.onDelete && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem tone="danger" onSelect={bulk.onDelete}><Trash2 className="size-4" /> {bulk.labels?.delete ?? 'Delete'}</DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {onCreate && <Button onClick={onCreate}><SquarePlus className="size-4" /> Create</Button>}
      </div>
    </div>
  );
}
