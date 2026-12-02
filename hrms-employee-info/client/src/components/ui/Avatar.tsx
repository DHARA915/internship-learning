import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const avatarVariants = cva('grid shrink-0 place-items-center rounded-full font-bold text-white', {
  variants: {
    size: {
      xs: 'h-6 w-6 text-[10px]',
      sm: 'h-[30px] w-[30px] text-[11px]',
      md: 'h-10 w-10 text-md',
      lg: 'h-[72px] w-[72px] text-2xl',
    },
  },
  defaultVariants: { size: 'md' },
});

interface AvatarProps extends VariantProps<typeof avatarVariants> {
  first?: string | null; last?: string | null; className?: string;
}

/** Initials avatar; background hue is derived from the name so it stays stable. */
export function Avatar({ first, last, size, className }: AvatarProps) {
  const initials = `${(first || '?')[0]}${(last || '')[0] || ''}`.toUpperCase();
  const hue = [...`${first}${last}`].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <div className={cn(avatarVariants({ size }), className)} style={{ background: `hsl(${hue} 55% 46%)` }}>
      {initials}
    </div>
  );
}
