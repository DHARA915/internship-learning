import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const photoVariants = cva('grid shrink-0 place-items-end justify-center overflow-hidden rounded-md border border-line bg-line-soft', {
  variants: { size: { sm: 'h-8 w-8', md: 'h-10 w-10', lg: 'h-16 w-16' } },
  defaultVariants: { size: 'md' },
});

interface PhotoProps extends VariantProps<typeof photoVariants> { src?: string | null; alt: string; className?: string }

/** Employee photo thumbnail; shows a grey silhouette when there is no photo. */
export function Photo({ src, alt, size, className }: PhotoProps) {
  return (
    <div className={cn(photoVariants({ size }), className)}>
      {src ? <img src={src} alt={alt} className="h-full w-full object-cover" /> : (
        <svg viewBox="0 0 40 40" className="h-[88%] w-[88%] text-line-strong" aria-label={`${alt} (no photo)`} role="img">
          <circle cx="20" cy="15" r="8" fill="currentColor" />
          <path d="M4 40c0-9 7-15 16-15s16 6 16 15z" fill="currentColor" />
        </svg>
      )}
    </div>
  );
}
