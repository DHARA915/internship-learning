import { Download, Settings, SquareCheck, SquareX, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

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

/** The Actions menu of a request list (export, bulk approve / reject, delete): nothing shows while no action is allowed. */
export function RequestBulkMenu({ bulk }: { bulk: RequestBulkActions }) {
  if (!(bulk.onExport || bulk.onApprove || bulk.onReject || bulk.onDelete)) return null;
  return (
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
  );
}
