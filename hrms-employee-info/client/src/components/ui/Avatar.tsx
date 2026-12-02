import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const avatarVariants = cva('relative inline-grid shrink-0 place-items-end justify-center overflow-hidden rounded-full bg-[#2f3640]', {
  variants: {
    size: { xs: 'h-6 w-6', sm: 'h-8 w-8', md: 'h-11 w-11', lg: 'h-12 w-12', xl: 'h-[88px] w-[88px]' },
  },
  defaultVariants: { size: 'md' },
});

const statusDot = cva('absolute bottom-0 right-0 rounded-full border-2 border-surface', {
  variants: {
    status: { online: 'bg-success', offline: 'bg-danger' },
    size: { xs: 'h-2 w-2', sm: 'h-2.5 w-2.5', md: 'h-3 w-3', lg: 'h-3 w-3', xl: 'h-4 w-4' },
  },
});

interface AvatarProps extends VariantProps<typeof avatarVariants> {
  src?: string | null; alt?: string; className?: string;
  /** small green/red dot (Horilla shows active/inactive on cards) */
  status?: 'online' | 'offline';
}

/** Round profile picture; default is the grey silhouette Horilla shows when there is no photo. */
export function Avatar({ src, alt = '', size, className, status }: AvatarProps) {
  return (
    <span className={cn('relative inline-block shrink-0', className)}>
      <span className={avatarVariants({ size })}>
        {src ? <img src={src} alt={alt} className="h-full w-full object-cover" /> : (
          <svg viewBox="0 0 40 40" className="h-[92%] w-[92%] text-[#c9ced6]" role="img" aria-label={alt || 'No photo'}>
            <circle cx="20" cy="15" r="7.5" fill="currentColor" />
            <path d="M5 40c0-8.5 6.7-14 15-14s15 5.5 15 14z" fill="currentColor" />
          </svg>
        )}
      </span>
      {status && <span className={statusDot({ status, size })} />}
    </span>
  );
}
