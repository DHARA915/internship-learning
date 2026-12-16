import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Plus, X } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import type { ComboboxOption } from './combobox';
import { Button } from './button';

const boxVariants = cva(
  'flex min-h-9 w-full cursor-text flex-wrap items-center gap-1 rounded-md border bg-card px-1.5 py-1 text-xs transition-colors focus-within:border-primary-hover',
  { variants: { state: { default: 'border-input', invalid: '!border-destructive' } }, defaultVariants: { state: 'default' } },
);

interface MultiComboboxProps extends VariantProps<typeof boxVariants> {
  id?: string;
  value: string[];
  onChange: (value: string[]) => void;
  onBlur?: () => void;
  options: ComboboxOption[];
  placeholder?: string;
  emptyText?: string;
  onCreate?: (query: string) => void;
  createLabel?: string;
  /** Nothing can be typed, added or removed; the box shows the not-allowed cursor like every other disabled field. */
  disabled?: boolean;
  'aria-label'?: string;
}

/**
 * Searchable multi select (select2 "tags" style): chosen values are chips with ✕, the search box sits after them,
 * the list shows only what is not chosen yet. Keyboard: ↑ ↓ Enter Esc; Backspace on empty removes the last chip.
 */
export function MultiCombobox({ id, value, onChange, onBlur, options, placeholder = 'Select…', emptyText = 'No results found', onCreate, createLabel = 'Create New', state, disabled, ...aria }: MultiComboboxProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const chosen = value.map((currentValue) => options.find((option) => option.value === currentValue)).filter((comboboxOption): comboboxOption is ComboboxOption => !!comboboxOption);
  const filtered = useMemo(
    () => options.filter((option) => !value.includes(option.value) && (!query || option.label.toLowerCase().includes(query.toLowerCase()))),
    [options, value, query],
  );
  const count = filtered.length + (onCreate ? 1 : 0);

  const add = (comboboxOption: ComboboxOption) => { onChange([...value, comboboxOption.value]); setQuery(''); setActive(0); input.current?.focus(); };
  const remove = (valueItem: string) => onChange(value.filter((currentValue) => currentValue !== valueItem));
  const create = () => { const queryBuilder = query; setOpen(false); setQuery(''); onCreate?.(queryBuilder); };
  const move = (delta: number) => {
    const next = (active + delta + count) % Math.max(count, 1);
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: 'nearest' });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); if (!open) setOpen(true); else move(1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); if (open) move(-1); }
    else if (event.key === 'Enter' && open) { event.preventDefault(); const comboboxOption = filtered[active]; if (comboboxOption) add(comboboxOption); else if (onCreate && active === filtered.length) create(); }
    else if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); setQuery(''); }
    else if (event.key === 'Backspace' && !query && value.length) remove(value[value.length - 1]!);
  };

  return (
    <Popover.Root open={open} onOpenChange={(currentOpen) => { setOpen(currentOpen); if (!currentOpen) setQuery(''); }}>
      <Popover.Anchor asChild>
        <div className={cn(boxVariants({ state }), disabled && 'cursor-not-allowed opacity-60')} aria-disabled={disabled || undefined} onMouseDown={(event) => { if (!disabled && event.target === event.currentTarget) { event.preventDefault(); input.current?.focus(); setOpen(true); } }}>
          {chosen.map((comboboxOption) => (
            <span key={comboboxOption.value} className="inline-flex items-center gap-1 rounded border border-primary-line bg-accent py-0.5 pr-1 pl-2 text-xs text-primary">
              {comboboxOption.label}
              <Button variant="bare" type="button" aria-label={`Remove ${comboboxOption.label}`} tabIndex={-1} disabled={disabled} onClick={() => remove(comboboxOption.value)} className="grid place-items-center hover:text-primary-hover disabled:cursor-not-allowed">
                <X className="size-3" />
              </Button>
            </span>
          ))}
          <input
            ref={input}
            id={id}
            disabled={disabled}
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && active < count ? `${listId}-${active}` : undefined}
            aria-label={aria['aria-label']}
            autoComplete="off"
            className="h-6 min-w-[80px] flex-1 bg-transparent px-1 text-xs text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
            placeholder={chosen.length ? '' : placeholder}
            value={query}
            onChange={(event) => { setQuery(event.target.value); setActive(0); if (!open) setOpen(true); }}
            onFocus={() => { setActive(0); setOpen(true); }}
            onClick={() => !open && setOpen(true)}
            onKeyDown={onKeyDown}
            onBlur={() => onBlur?.()}
          />
        </div>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={0}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => { if (event.target instanceof Node && input.current?.parentElement?.contains(event.target)) event.preventDefault(); }}
          className="z-[90] w-[var(--radix-popover-trigger-width)] overflow-hidden rounded-b-md border border-t-0 border-line-filter bg-popover shadow-pop"
        >
          <ul ref={list} id={listId} role="listbox" aria-multiselectable className="max-h-[200px] overflow-y-auto py-0.5">
            {filtered.length === 0 && <li className="px-2 py-2 text-[13px] text-muted-foreground">{emptyText}</li>}
            {filtered.map((comboboxOption, index) => (
              <li key={comboboxOption.value} id={`${listId}-${index}`} role="option" aria-selected={false}
                onMouseEnter={() => setActive(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => add(comboboxOption)}
                className={cn('cursor-pointer truncate px-2 py-1.5 text-[13px]', index === active ? 'bg-accent text-primary' : 'text-foreground')}>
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
}
