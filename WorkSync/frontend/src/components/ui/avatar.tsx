import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { avatarColor, initials } from '@/utils/avatar';

const avatarVariants = cva('relative inline-block shrink-0', {
  variants: {
    size: { xs: 'size-6', sm: 'size-8', md: 'size-11', lg: 'size-12', xl: 'size-[88px]', profile: 'size-[120px]' },
    shape: { circle: '[--avatar-radius:9999px]', square: '[--avatar-radius:12px]' },
  },
  defaultVariants: { size: 'md', shape: 'circle' },
});
const dotVariants = cva('absolute right-0 bottom-0 rounded-full border-2 border-card', {
  variants: { status: { online: 'bg-success', offline: 'bg-destructive' }, size: { xs: 'size-2', sm: 'size-2.5', md: 'size-3', lg: 'size-3', xl: 'size-4', profile: 'right-1.5 bottom-1.5 size-4' } },
});

interface AvatarProps extends VariantProps<typeof avatarVariants> {
  src?: string | null; alt?: string; status?: 'online' | 'offline'; className?: string;
  /** No photo + `name`: coloured initials (org chart) instead of the grey silhouette. `colorSeed` picks the colour (e.g. the id). */
  name?: string; colorSeed?: number;
}

/** Profile picture (round, or rounded square on the profile header); grey silhouette (Horilla default) when there is no photo. */
export function Avatar({ src, alt = '', size, shape, status, className, name, colorSeed = 0 }: AvatarProps) {
  if (!src && name) {
    return (
      <span className={cn(avatarVariants({ size, shape }), className)}>
        <span role="img" aria-label={alt || name} style={{ backgroundColor: avatarColor(colorSeed) }}
          className="grid size-full place-items-center rounded-[var(--avatar-radius)] text-[15px] font-semibold text-white">{initials(name)}</span>
        {status && <span className={dotVariants({ status, size })} />}
      </span>
    );
  }
  return (
    <span className={cn(avatarVariants({ size, shape }), className)}>
      <span className="grid size-full place-items-end justify-center overflow-hidden rounded-[var(--avatar-radius)] bg-[#2f3640]">
        {src ? <img src={src} alt={alt} className="size-full object-cover" /> : (
          <svg viewBox="0 0 40 40" className="size-[92%] text-[#c9ced6]" role="img" aria-label={alt || 'No photo'}>
            <circle cx="20" cy="15" r="7.5" fill="currentColor" />
            <path d="M5 40c0-8.5 6.7-14 15-14s15 5.5 15 14z" fill="currentColor" />
          </svg>
        )}
      </span>
      {status && <span className={dotVariants({ status, size })} />}
    </span>
  );
}
