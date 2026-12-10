import type { ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';

const rowActionVariants = cva('grid size-7 shrink-0 place-items-center rounded-md transition-colors [&_svg]:size-4', {
  variants: {
    tone: {
      light: 'bg-surface-icon text-text-icon hover:bg-accent hover:text-primary',
      danger: 'bg-destructive text-white hover:opacity-90',
      success: 'bg-success text-white hover:opacity-90',
    },
  },
  defaultVariants: { tone: 'light' },
});

interface Props extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof rowActionVariants> {
  /** Used as tooltip and accessible name. */
  label: string;
}

/** An empty 28px slot where a row has no such action, so the icons of every row line up in the same columns. */
export const RowActionSpacer = () => <span aria-hidden className="size-7 shrink-0" />;

/** 28px square row action (Horilla): light, red (danger) or green (success). */
export function RowActionButton({ label, tone, className, ...props }: Props) {
  return <Button variant="bare" type="button" title={label} aria-label={label} className={cn(rowActionVariants({ tone }), className)} {...props} />;
}
