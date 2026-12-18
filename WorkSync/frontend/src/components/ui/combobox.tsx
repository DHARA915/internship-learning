import { forwardRef, useId, useImperativeHandle, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { ChevronDown, Plus, X } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { Button } from './button';

export interface ComboboxOption { value: string; label: string }

export const fieldVariants = cva(
  'h-[38px] w-full rounded-lg border bg-card px-2 pr-7 text-[13px] text-foreground outline-none transition-colors placeholder:text-muted-foreground',
  {
    variants: {
      look: {
        filter: 'border-line-filter focus:border-primary',
        form: 'h-9 rounded-md border-input text-xs focus:border-primary-hover',
        compact: 'h-8 rounded-md border-input text-xs focus:border-primary-hover',
      },
      state: { default: '', invalid: '!border-destructive' },
    },
    defaultVariants: { look: 'filter', state: 'default' },
  },
);

interface ComboboxProps extends VariantProps<typeof fieldVariants> {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  /** Hide the small ✕ clear button (e.g. for required choices like page size). */
  clearable?: boolean;
  className?: string;
  options: ComboboxOption[];
  placeholder?: string;
  emptyText?: string;
  /** Adds a last "Create New …" option (Horilla); receives the typed search text to prefill the name. */
  onCreate?: (query: string) => void;
  createLabel?: string;
  'aria-label'?: string;
}

/**
 * Searchable single select (Horilla / select2 style): the field itself is the search box,
 * the list opens below, typing filters it. Keyboard: ↑ ↓ Enter Esc; Backspace on empty clears.
 */
export const Combobox = forwardRef<HTMLInputElement, ComboboxProps>(function Combobox(
  { id, name, value, onChange, onBlur, disabled, clearable = true, className, options, placeholder = 'Select…', emptyText = 'No results found', onCreate, createLabel = 'Create New', look, state, ...aria },
  ref,
) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  useImperativeHandle(ref, () => input.current as HTMLInputElement);

  const selected = options.find((option) => option.value === value);
  const filtered = useMemo(
    () => (query ? options.filter((option) => option.label.toLowerCase().includes(query.toLowerCase())) : options),
    [options, query],
  );

  const openList = () => {
    setQuery('');
    setActive(Math.max(0, options.findIndex((option) => option.value === value)));
    setOpen(true);
  };
  const choose = (comboboxOption: ComboboxOption) => {
    onChange(comboboxOption.value);
    setOpen(false);
    setQuery('');
  };
  const count = filtered.length + (onCreate ? 1 : 0);
  const create = () => { const queryBuilder = query; setOpen(false); setQuery(''); onCreate?.(queryBuilder); };
  const move = (delta: number) => {
    const next = (active + delta + count) % Math.max(count, 1);
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: 'nearest' });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); if (!open) openList(); else move(1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); if (open) move(-1); }
    else if (event.key === 'Enter' && open) { event.preventDefault(); const comboboxOption = filtered[active]; if (comboboxOption) choose(comboboxOption); else if (onCreate && active === filtered.length) create(); }
    else if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); setQuery(''); }
    else if (event.key === 'Backspace' && !query && value) onChange('');
  };

  return (
    <Popover.Root open={open} onOpenChange={(currentOpen) => (currentOpen ? openList() : (setOpen(false), setQuery('')))}>
      <Popover.Anchor asChild>
        <div className={cn('relative', className)}>
          <input
            ref={input}
            id={id}
            name={name}
            disabled={disabled}
            aria-invalid={state === 'invalid' || undefined}
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && active < count ? `${listId}-${active}` : undefined}
            aria-label={aria['aria-label']}
            autoComplete="off"
            className={cn(fieldVariants({ look, state }), 'pr-8', selected && !open && 'placeholder:text-foreground', disabled && 'cursor-default opacity-60')}
            placeholder={selected?.label ?? placeholder}
            value={open ? query : ''}
            onChange={(event) => { setQuery(event.target.value); setActive(0); if (!open) setOpen(true); }}
            onFocus={() => !open && openList()}
            onClick={() => !open && openList()}
            onKeyDown={onKeyDown}
            onBlur={() => onBlur?.()}
          />
          {selected && clearable && !disabled && (
            <Button variant="bare" type="button" aria-label="Clear selection" tabIndex={-1}
              onClick={() => { onChange(''); input.current?.focus(); }}
              className="absolute inset-y-0 right-7 grid place-items-center text-muted-foreground hover:text-foreground">
              <X className="size-3.5" />
            </Button>
          )}
          <ChevronDown aria-hidden="true" className={cn('pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-transform', open && 'rotate-180')} />
        </div>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={0}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => { if (event.target === input.current) event.preventDefault(); }}
          className="z-[90] w-[var(--radix-popover-trigger-width)] overflow-hidden rounded-b-md border border-t-0 border-line-filter bg-popover shadow-pop"
        >
          <ul ref={list} id={listId} role="listbox" className="max-h-[200px] overflow-y-auto py-0.5">
            {filtered.length === 0 && <li className="px-2 py-2 text-[13px] text-muted-foreground">{emptyText}</li>}
            {filtered.map((comboboxOption, index) => (
              <li
                key={comboboxOption.value}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={comboboxOption.value === value}
                onMouseEnter={() => setActive(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(comboboxOption)}
                className={cn('cursor-pointer truncate px-2 py-1.5 text-[13px]',
                  index === active ? 'bg-accent text-primary' : 'text-foreground', comboboxOption.value === value && 'font-semibold')}
              >
                {comboboxOption.label}
              </li>
            ))}
            {onCreate && (
              <li id={`${listId}-${filtered.length}`} role="option" aria-selected={false}
                onMouseEnter={() => setActive(filtered.length)} onMouseDown={(event) => event.preventDefault()} onClick={create}
                className={cn('sticky bottom-0 flex cursor-pointer items-center gap-1.5 border-t border-border px-2 py-1.5 text-[13px] font-medium text-primary',
                  active === filtered.length ? 'bg-accent' : 'bg-popover')}>
                <Plus className="size-3.5" />{createLabel}
              </li>
            )}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
});
