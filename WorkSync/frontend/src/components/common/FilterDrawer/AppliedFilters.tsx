import { Bookmark, CircleX, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface AppliedFilter { key: string; label: string; value: string }

interface Props {
  items: AppliedFilter[];
  onRemove: (key: string) => void;
  onClearAll: () => void;
  /** Shows the green Save button when provided. */
  onSave?: () => void;
}

/** Horilla applied-filters row: red "Filters:" pill, bordered chips with ⓧ, green Save, red ✕ clear-all. */
export function AppliedFilters({ items, onRemove, onClearAll, onSave }: Props) {
  if (!items.length) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-end gap-2 max-md:justify-start">
      <span className="inline-flex h-8 items-center rounded-full bg-primary px-4 text-[13px] font-bold text-white">Filters:</span>
      {items.map((appliedFilter) => (
        <span key={appliedFilter.key} className="inline-flex h-8 items-center gap-2 rounded-full border border-primary bg-card pr-1.5 pl-3 text-[13px] font-semibold text-foreground">
          {appliedFilter.label}:&nbsp;{appliedFilter.value}
          <Button variant="ghost" size="iconSm" aria-label={`Remove ${appliedFilter.label} filter`} onClick={() => onRemove(appliedFilter.key)} className="size-auto text-primary hover:bg-transparent hover:text-primary-active">
            <CircleX className="size-[18px]" />
          </Button>
        </span>
      ))}
      {onSave && (
        <Button size="sm" onClick={onSave} className="gap-1.5 rounded-lg bg-success px-4 text-[13px] font-medium text-white hover:bg-success hover:opacity-90">
          <Bookmark className="size-3.5" /> Save
        </Button>
      )}
      <Button size="icon" onClick={onClearAll} aria-label="Clear all filters" title="Clear all filters" className="h-8 w-10 rounded-full">
        <X className="size-4" />
      </Button>
    </div>
  );
}
