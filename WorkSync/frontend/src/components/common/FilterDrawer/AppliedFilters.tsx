import { Bookmark, CircleX, X } from 'lucide-react';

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
    <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
      <span className="inline-flex h-8 items-center rounded-full bg-primary px-4 text-[13px] font-bold text-white">Filters:</span>
      {items.map((appliedFilter) => (
        <span key={appliedFilter.key} className="inline-flex h-8 items-center gap-2 rounded-full border border-primary bg-card pr-1.5 pl-3 text-[13px] font-semibold text-foreground">
          {appliedFilter.label}:&nbsp;{appliedFilter.value}
          <button type="button" aria-label={`Remove ${appliedFilter.label} filter`} onClick={() => onRemove(appliedFilter.key)} className="grid place-items-center text-primary hover:text-primary-active">
            <CircleX className="size-[18px]" />
          </button>
        </span>
      ))}
      {onSave && (
        <button type="button" onClick={onSave} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-success px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90">
          <Bookmark className="size-3.5" /> Save
        </button>
      )}
      <button type="button" onClick={onClearAll} aria-label="Clear all filters" title="Clear all filters"
        className="grid h-8 w-10 place-items-center rounded-full bg-primary text-white transition-colors hover:bg-primary-active">
        <X className="size-4" />
      </button>
    </div>
  );
}
