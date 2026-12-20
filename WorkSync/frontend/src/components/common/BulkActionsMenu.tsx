import type { ReactNode } from 'react';
import { Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export interface BulkAction {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  /** `danger` (Delete, Reject) goes last, after a separator. */
  tone?: 'default' | 'danger';
  /** Usually "nothing is selected yet" or "a request is already running". */
  disabled?: boolean;
}

/**
 * The Actions menu after Filter on a list: every bulk action (approve, reject, confirm, mark paid, delete ...) lives here and works on the rows ticked in the grid
 * (the bar above the grid only counts them: Select (N) / Unselect All). Pass `false` for an action the person may not use; the menu is not shown when none is left.
 */
export function BulkActionsMenu({ actions }: { actions: (BulkAction | false | null | undefined)[] }) {
  const allowed = actions.filter((action): action is BulkAction => !!action);
  if (!allowed.length) return null;
  const normal = allowed.filter((action) => action.tone !== 'danger');
  const danger = allowed.filter((action) => action.tone === 'danger');
  const item = (action: BulkAction) => (
    <DropdownMenuItem key={action.label} tone={action.tone === 'danger' ? 'danger' : undefined} disabled={action.disabled} onSelect={action.onSelect}>{action.icon} {action.label}</DropdownMenuItem>
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="outline"><Settings className="size-4" /> Actions</Button></DropdownMenuTrigger>
      <DropdownMenuContent>
        {normal.map(item)}
        {normal.length > 0 && danger.length > 0 && <DropdownMenuSeparator />}
        {danger.map(item)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
