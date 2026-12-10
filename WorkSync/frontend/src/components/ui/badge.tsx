import type { CSSProperties, HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

/**
 * The only badge in the project. Pick the look with variants, never with colour classes:
 *  - tone: the colour (neutral, primary, success, danger, warning, info, purple, teal, indigo, pink, accent, inverse). A state's tone is in `STATE_TONE` (stateColors.ts).
 *  - size: `sm` (default), `xs` (small value chips), `dot` (a round count), `round` / `roundLg` (a round label such as a weekday's initials).
 *  - outlined: a border in the tone's colour on a plain background (for example "Accepted, waiting for the manager").
 *  - color: any CSS colour a person chose (a tag's colour): the badge is tinted with it instead of using a tone.
 */
export const badgeVariants = cva('inline-flex items-center gap-1.5 rounded-full font-medium', {
  variants: {
    tone: {
      neutral: 'bg-muted text-text-soft',
      primary: 'bg-primary text-primary-foreground',
      success: 'bg-success-soft text-success',
      danger: 'bg-danger-soft text-destructive',
      warning: 'bg-warning-soft text-warning',
      info: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
      purple: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
      teal: 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300',
      indigo: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
      pink: 'bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300',
      accent: 'bg-accent text-primary',
      inverse: 'bg-foreground text-background',
      custom: '',
    },
    size: {
      sm: 'px-2.5 py-0.5 text-xs',
      xs: 'px-1.5 py-0.5 text-[11px]',
      dot: 'h-4 min-w-4 justify-center px-1 text-[10px] leading-none',
      round: 'size-6 shrink-0 justify-center text-[10px]',
      roundLg: 'size-10 shrink-0 justify-center text-xs',
    },
    outlined: { true: 'border border-current bg-card' },
  },
  defaultVariants: { tone: 'neutral', size: 'sm' },
});

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>['tone']>;

/** The tint of a chosen colour: a soft background, a darker label and a border, readable in light and dark. */
const tintOf = (color: string): CSSProperties => ({
  background: `color-mix(in srgb, ${color} 18%, var(--card))`,
  color: `color-mix(in srgb, ${color} 70%, var(--foreground))`,
  borderColor: `color-mix(in srgb, ${color} 55%, var(--card))`,
});

export const Badge = ({ className, tone, size, outlined, color, style, ...rest }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) => (
  <span className={cn(badgeVariants({ tone: color ? 'custom' : tone, size, outlined }), color && 'border', className)} style={color ? { ...tintOf(color), ...style } : style} {...rest} />
);
