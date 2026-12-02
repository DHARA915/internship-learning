import { Search, X } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Toolbar search (Horilla: 258×36, brand outline). */
export function SearchInput({ value, onChange, placeholder = 'Search', className }: {
  value: string; onChange: (v: string) => void; placeholder?: string; className?: string;
}) {
  return (
    <div className={cn('flex h-9 w-full items-center gap-2 rounded-md border border-primary bg-card px-2.5 text-muted-foreground sm:w-[258px]', className)}>
      <Search className="size-3.5 shrink-0" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none [&::-webkit-search-cancel-button]:hidden" />
      {value && <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="hover:text-foreground"><X className="size-3.5" /></button>}
    </div>
  );
}
