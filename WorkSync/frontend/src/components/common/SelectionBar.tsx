import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';

interface SelectionBarProps {
  /** Rows that "Select (N)" would select. */
  total: number;
  /** Rows selected now. */
  selected: number;
  onSelectAll: () => void;
  onClear: () => void;
  /** Extra buttons shown while something is selected (e.g. Delete). */
  children?: ReactNode;
  className?: string;
}

/** Horilla list selection: "Select (N)", then "Unselect All · N selected" plus any bulk actions. */
export function SelectionBar({ total, selected, onSelectAll, onClear, children, className }: SelectionBarProps) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {selected === 0 ? (
        <Button variant="outlinePrimary" size="sm" className="h-[34px] px-4" disabled={!total} onClick={onSelectAll}>Select ({total})</Button>
      ) : (
        <>
          <Button variant="outlinePrimary" size="sm" className="h-[34px] bg-accent px-4" onClick={onClear}>Unselect All</Button>
          <span className="text-xs text-text-soft"><strong className="text-primary">{selected}</strong> selected</span>
          {children}
        </>
      )}
    </div>
  );
}
