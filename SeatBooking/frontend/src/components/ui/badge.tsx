import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', {
  variants: {
    variant: {
      active: 'bg-emerald-100 text-emerald-800',
      inactive: 'bg-red-100 text-red-800',
      option: 'bg-slate-100 text-slate-700',
      warning: 'bg-amber-100 text-amber-800',
    },
  },
  defaultVariants: { variant: 'option' },
});

export function Badge({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
