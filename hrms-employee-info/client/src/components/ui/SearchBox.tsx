import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import Icon from '../Icon';

const searchVariants = cva(
  'flex items-center gap-1.5 rounded border border-line-strong bg-surface px-2 text-ink-muted focus-within:border-primary',
  {
    variants: { size: { sm: 'h-[30px]', md: 'h-8' }, width: { auto: 'w-full', md: 'w-full sm:w-[220px]' } },
    defaultVariants: { size: 'md', width: 'md' },
  },
);

interface SearchBoxProps extends VariantProps<typeof searchVariants> {
  value: string; onChange: (v: string) => void; placeholder: string; className?: string;
}

export function SearchBox({ value, onChange, placeholder, size, width, className }: SearchBoxProps) {
  return (
    <div className={cn(searchVariants({ size, width }), className)}>
      <Icon name="search" />
      <input className="min-w-0 flex-1 border-0 bg-transparent text-ink outline-none placeholder:text-ink-faint"
        placeholder={placeholder} value={value} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
      {value && (
        <button type="button" className="grid place-items-center rounded p-0.5 hover:bg-line-soft" onClick={() => onChange('')} aria-label="Clear search">
          <Icon name="x" size={12} />
        </button>
      )}
    </div>
  );
}
