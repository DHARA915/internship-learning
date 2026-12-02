import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const logoVariants = cva('inline-block shrink-0', {
  variants: {
    size: {
      sm: 'h-7 w-9',
      md: 'h-10 w-[52px]',
      lg: 'h-[62px] w-20', // auth screens (same footprint as the Horilla login mark)
    },
  },
  defaultVariants: { size: 'md' },
});

/** WorkSync mark: brand-red circle with a bold "W" overlapping it (own brand, not Horilla's). */
export function BrandLogo({ size, className }: VariantProps<typeof logoVariants> & { className?: string }) {
  return (
    <svg viewBox="0 0 80 62" className={cn(logoVariants({ size }), className)} role="img" aria-label="WorkSync">
      <circle cx="40" cy="34" r="27" fill="var(--color-primary)" />
      <path
        d="M10 10h13l7 27 9-27h9l9 27 7-27h13L65 58H53L44 31l-9 27H23z"
        fill="currentColor"
        className="text-foreground"
      />
    </svg>
  );
}
