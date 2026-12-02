import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { APP_LOGO, APP_NAME } from '@/constants/app';

const logoVariants = cva('block h-auto shrink-0', {
  variants: {
    size: {
      sm: 'w-9',
      md: 'w-[52px]',
      lg: 'w-20', // auth screens: 80px wide (80x62), as on the Horilla login
    },
  },
  defaultVariants: { size: 'md' },
});

/** Product logo (APP_LOGO) with APP_NAME as alt text. */
export function BrandLogo({ size, className }: VariantProps<typeof logoVariants> & { className?: string }) {
  return <img src={APP_LOGO} alt={APP_NAME} className={cn(logoVariants({ size }), className)} draggable={false} />;
}
