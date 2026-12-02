import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import Icon from '../Icon';

const searchVariants = cva('flex items-center gap-2 border bg-surface-field px-2.5 text-ink-muted', {
  variants: {
    /** page = toolbar search (brand outline); find = filter drawer "Find a filter" */
    look: {
      page: 'h-9 rounded-md border-primary text-base',
      find: 'h-9 rounded-lg border-line-filter bg-surface-find text-[12.5px]',
      plain: 'h-8 rounded-md border-line-field text-xs focus-within:border-primary',
    },
    width: { auto: 'w-full', md: 'w-full sm:w-[258px]' },
  },
  defaultVariants: { look: 'page', width: 'md' },
});

interface SearchBoxProps extends VariantProps<typeof searchVariants> {
  value: string; onChange: (v: string) => void; placeholder: string; className?: string; icon?: boolean;
}

export function SearchBox({ value, onChange, placeholder, look, width, className, icon = true }: SearchBoxProps) {
  return (
    <div className={cn(searchVariants({ look, width }), className)}>
      {icon && <Icon name="search" size={14} />}
      <input className="min-w-0 flex-1 border-0 bg-transparent text-ink outline-none"
        placeholder={placeholder} value={value} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
      {value && (
        <button type="button" className="grid place-items-center rounded p-0.5 hover:text-ink" onClick={() => onChange('')} aria-label="Clear search">
          <Icon name="x" size={12} />
        </button>
      )}
    </div>
  );
}
