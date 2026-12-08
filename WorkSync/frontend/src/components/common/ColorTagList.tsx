import * as Tooltip from '@radix-ui/react-tooltip';
import { cn } from '@/lib/cn';
import { ColorTag } from './ColorTag';

interface Tag { id?: number; name: string; color: string }

/**
 * Coloured tags in one line: the first `max`, then a "+n" chip. Hovering or focusing the chip shows every tag.
 */
export function ColorTagList({ tags, max = 2, className }: { tags: Tag[]; max?: number; className?: string }) {
  if (!tags.length) return null;
  const shown = tags.slice(0, max);
  const more = tags.length - shown.length;
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1.5', className)}>
      {shown.map((tag) => <ColorTag key={tag.id ?? tag.name} name={tag.name} color={tag.color} />)}
      {more > 0 && (
        <Tooltip.Provider delayDuration={100}>
          <Tooltip.Root>
            <Tooltip.Trigger asChild>
              <span tabIndex={0} aria-label={`${more} more tags: ${tags.slice(max).map((tag) => tag.name).join(', ')}`}
                onClick={(event) => event.stopPropagation()}
                className="cursor-default rounded-full border border-border bg-card px-2 py-px text-[11px] leading-[1.4] font-medium text-text-soft outline-none hover:border-primary-line focus-visible:ring-2 focus-visible:ring-ring/30">
                +{more}
              </span>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content side="top" align="center" sideOffset={6} collisionPadding={12}
                className="z-[80] max-w-[280px] rounded-md border border-border bg-card p-2.5 shadow-pop data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0">
                <p className="mb-1.5 text-[11px] font-semibold text-text-label">All tags ({tags.length})</p>
                <span className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => <ColorTag key={tag.id ?? tag.name} name={tag.name} color={tag.color} />)}
                </span>
                <Tooltip.Arrow className="fill-card" />
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      )}
    </span>
  );
}
