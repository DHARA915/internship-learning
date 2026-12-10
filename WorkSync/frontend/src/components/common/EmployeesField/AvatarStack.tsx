import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import * as Popover from '@radix-ui/react-popover';
import { X } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';

export interface StackPerson { id: number; name: string; photo_url?: string | null }

interface Props {
  people: StackPerson[];
  /** Popover heading (Horilla: "Employees"). */
  title?: string;
  /** Avatars drawn before "+n" (default 3). */
  max?: number;
  /** Adds ✕ per person in the popover. */
  onRemove?: (person: StackPerson) => void;
}

/**
 * Horilla avatar stack: overlapping round photos; hovering (or focusing) shows the full list with names,
 * and a remove ✕ per person when `onRemove` is given. Clicks don't reach the row underneath.
 */
export function AvatarStack({ people, title = 'Employees', max = 3, onRemove }: Props) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number>(undefined);
  const show = () => { window.clearTimeout(timer.current); setOpen(true); };
  const hide = () => { timer.current = window.setTimeout(() => setOpen(false), 120); };
  if (!people.length) return <span className="text-muted-foreground">None</span>;
  const extra = people.length - max;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button variant="bare" type="button" aria-label={`${title}: ${people.map((stackPerson) => stackPerson.name).join(', ')}`}
          onClick={(event) => event.stopPropagation()} onMouseEnter={show} onMouseLeave={hide}
          className="flex items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
          {people.slice(0, max).map((stackPerson, index) => (
            <Avatar key={stackPerson.id} size="xs" src={stackPerson.photo_url} alt={stackPerson.name} className={index ? '-ml-2 rounded-full ring-2 ring-card' : 'rounded-full ring-2 ring-card'} />
          ))}
          {extra > 0 && <span className="-ml-2 grid size-6 place-items-center rounded-full bg-muted text-[10px] font-semibold ring-2 ring-card">+{extra}</span>}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="bottom" align="start" sideOffset={6} onMouseEnter={show} onMouseLeave={hide} onClick={(event) => event.stopPropagation()}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="z-50 max-h-64 min-w-[200px] overflow-y-auto rounded-md border border-border bg-card p-2 text-xs shadow-lg">
          <p className="mb-1.5 px-1 font-semibold text-foreground">{title}</p>
          <ul className="space-y-0.5">
            {people.map((stackPerson) => (
              <li key={stackPerson.id} className="flex items-center gap-2 rounded px-1 py-1 hover:bg-muted">
                <Avatar size="xs" src={stackPerson.photo_url} alt="" />
                <span className="min-w-0 flex-1 truncate text-foreground">{stackPerson.name}</span>
                {onRemove && (
                  <Button variant="ghost" size="iconSm" aria-label={`Remove ${stackPerson.name}`} title="Remove" onClick={() => onRemove(stackPerson)}
                    className="size-5 rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                    <X className="size-3.5" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
