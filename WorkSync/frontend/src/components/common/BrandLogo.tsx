import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const logoVariants = cva('grid shrink-0 place-items-center rounded-2xl bg-primary font-bold text-primary-foreground', {
  variants: { size: { sm: 'size-7 rounded-full text-xs', md: 'size-10 text-base', lg: 'size-16 text-2xl' } },
  defaultVariants: { size: 'md' },
});

/** WorkSync mark (own brand). */
export function BrandLogo({ size, className }: VariantProps<typeof logoVariants> & { className?: string }) {
  return (
    <span className={cn(logoVariants({ size }), className)} aria-hidden>
      W
    </span>
  );
}
