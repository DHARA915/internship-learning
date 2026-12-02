import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { APP_NAME } from '@/constants/app';

const logoVariants = cva('block shrink-0', {
  variants: {
    size: {
      sm: 'h-7 w-9',
      md: 'h-10 w-[52px]',
      lg: 'h-[62px] w-20', // auth screens: same footprint as the Horilla login mark
    },
  },
  defaultVariants: { size: 'md' },
});

/** App mark: brand-red circle with the first letter of APP_NAME overlapping it. */
export function BrandLogo({ size, className }: VariantProps<typeof logoVariants> & { className?: string }) {
  const letter = APP_NAME.trim().charAt(0).toUpperCase();
  return (
    <svg viewBox="0 0 80 62" className={cn(logoVariants({ size }), className)} role="img" aria-label={APP_NAME}>
      <circle cx="40" cy="34" r="27" fill="var(--color-primary)" />
      <text
        x="40"
        y="50"
        textAnchor="middle"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="54"
        fontWeight="900"
        fill="currentColor"
        className="text-foreground"
      >
        {letter}
      </text>
    </svg>
  );
}
