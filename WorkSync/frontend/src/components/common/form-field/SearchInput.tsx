import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

/** Toolbar search (Horilla): 258×36, grey border, pale brand border on hover, dark border while typing. */
export function SearchInput({ value, onChange, placeholder = 'Search', className }: {
  value: string; onChange: (currentValue: string) => void; placeholder?: string; className?: string;
}) {
  return (
    <div className={cn('flex h-9 w-full items-center gap-2 rounded-md border border-input bg-card px-2.5 text-muted-foreground transition-colors sm:w-[258px] ' +
      'hover:border-primary-line focus-within:border-foreground focus-within:hover:border-foreground', className)}>
      <Search className="size-3.5 shrink-0" />
      <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none [&::-webkit-search-cancel-button]:hidden" />
      {value && <Button variant="ghost" size="iconSm" aria-label="Clear search" onClick={() => onChange('')} className="size-auto hover:bg-transparent hover:text-foreground"><X className="size-3.5" /></Button>}
    </div>
  );
}
