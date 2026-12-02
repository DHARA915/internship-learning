import * as Popover from '@radix-ui/react-popover';
import { SlidersHorizontal } from 'lucide-react';

interface Props {
  /** All optional columns, in display order. */
  columns: { key: string; header: string }[];
  visible: string[];
  onChange: (visible: string[]) => void;
  onReset?: () => void;
}

/** Show / hide columns (button in the Actions header). Keeps the configured column order. */
export function ColumnChooser({ columns, visible, onChange, onReset }: Props) {
  const toggle = (key: string) =>
    onChange(visible.includes(key) ? visible.filter((k) => k !== key) : columns.map((c) => c.key).filter((k) => k === key || visible.includes(k)));
  return (
    <Popover.Root>
      <Popover.Trigger aria-label="Show or hide columns" title="Show / hide columns"
        className="grid size-7 place-items-center rounded-md border border-border bg-surface-icon text-text-icon hover:text-primary">
        <SlidersHorizontal className="size-3.5" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="z-50 w-[230px] rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-pop">
          <p className="mb-2 text-[10.5px] font-bold tracking-wide text-text-label uppercase">Columns</p>
          <div className="max-h-[300px] space-y-1 overflow-y-auto">
            {columns.map((c) => (
              <label key={c.key} className="flex cursor-pointer items-center gap-2 py-1 text-xs">
                <input type="checkbox" checked={visible.includes(c.key)} onChange={() => toggle(c.key)} /> {c.header}
              </label>
            ))}
          </div>
          {onReset && <button type="button" onClick={onReset} className="mt-2 text-xs text-primary hover:underline">Reset to default</button>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
