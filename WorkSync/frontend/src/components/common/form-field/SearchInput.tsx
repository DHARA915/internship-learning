import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

interface SearchInputProps {
  id?: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  'aria-label'?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  inputRef?: (element: HTMLElement | null) => void;
  className?: string;
}

/**
 * The search box of a toolbar (Horilla): 258×36, grey border, pale brand border on hover, dark border while typing, a clear button once there is text.
 * Never used on its own: write `<FormField type="search" name="search" value={text} onChange={setText} />` and `InputField` renders this, the same way it renders
 * `PasswordInput` for `type="password"`. `inputClassName` is where a toolbar changes its size.
 */
export function SearchInput({ id, name, value, onChange, onBlur, placeholder = 'Search', 'aria-label': ariaLabel, disabled, autoFocus, inputRef, className }: SearchInputProps) {
  return (
    <div className={cn('flex h-9 w-full items-center gap-2 rounded-md border border-input bg-card px-2.5 text-muted-foreground transition-colors sm:w-[258px] ' +
      'hover:border-primary-line focus-within:border-foreground focus-within:hover:border-foreground', className)}>
      <Search className="size-3.5 shrink-0" />
      <input id={id} name={name} ref={inputRef} type="search" value={value} disabled={disabled} autoFocus={autoFocus} onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={ariaLabel ?? placeholder}
        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none [&::-webkit-search-cancel-button]:hidden" />
      {value && <Button variant="ghost" size="iconSm" aria-label="Clear search" onClick={() => onChange('')} className="size-auto hover:bg-transparent hover:text-foreground"><X className="size-3.5" /></Button>}
    </div>
  );
}
