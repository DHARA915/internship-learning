import { EllipsisVertical } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export interface MenuAction { label: string; onSelect: () => void; tone?: 'default' | 'danger' }

/** "⋮" button with a small menu (Edit / Delete …). Renders nothing when there are no actions. */
export function ActionsMenu({ label, actions }: { label: string; actions: MenuAction[] }) {
  if (!actions.length) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={label} onClick={(event) => event.stopPropagation()}
        className="grid size-7 shrink-0 place-items-center rounded-full text-foreground hover:bg-muted">
        <EllipsisVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-[135px]" onClick={(event) => event.stopPropagation()}>
        {actions.map((action) => <DropdownMenuItem key={action.label} tone={action.tone} onSelect={action.onSelect}>{action.label}</DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
