import { cn } from '@/lib/cn';

/** A small coloured tag chip: a soft tint of the colour with a darker label (Horilla FAQ / helpdesk tags). */
export function ColorTag({ name, color, className }: { name: string; color: string; className?: string }) {
  return (
    <span title={name} className={cn('inline-block max-w-[120px] truncate rounded-full border px-2 py-px text-[11px] leading-[1.4] font-medium', className)}
      style={{
        background: `color-mix(in srgb, ${color} 18%, var(--card))`,
        color: `color-mix(in srgb, ${color} 70%, var(--foreground))`,
        borderColor: `color-mix(in srgb, ${color} 55%, var(--card))`,
      }}>
      {name}
    </span>
  );
}
