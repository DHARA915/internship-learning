import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

/** Data-grid table (list views) or bordered tabular-section table. */
const tableVariants = cva('w-full border-collapse', {
  variants: { variant: { grid: '', tabular: 'min-w-[640px]' } },
  defaultVariants: { variant: 'grid' },
});
export const Table = ({ className, variant, ...p }: HTMLAttributes<HTMLTableElement> & VariantProps<typeof tableVariants>) => (
  <div className="overflow-x-auto"><table className={cn(tableVariants({ variant }), className)} {...p} /></div>
);

const thVariants = cva('select-none whitespace-nowrap bg-surface-muted text-left text-sm font-bold text-ink-soft', {
  variants: {
    variant: { grid: 'sticky top-0 border-b border-line px-3 py-[9px]', tabular: 'border border-line p-2' },
    sortable: { true: 'cursor-pointer hover:text-ink' },
  },
  defaultVariants: { variant: 'grid' },
});
export const Th = ({ className, variant, sortable, ...p }: ThHTMLAttributes<HTMLTableCellElement> & VariantProps<typeof thVariants>) => (
  <th className={cn(thVariants({ variant, sortable }), className)} {...p} />
);

const trVariants = cva('group', {
  variants: {
    interactive: { true: 'cursor-pointer hover:bg-surface-hover', false: '' },
    selected: { true: 'bg-surface-selected hover:bg-surface-selected', false: '' },
  },
  defaultVariants: { interactive: false, selected: false },
});
export const Tr = ({ className, interactive, selected, ...p }: HTMLAttributes<HTMLTableRowElement> & VariantProps<typeof trVariants>) => (
  <tr className={cn(trVariants({ interactive, selected }), className)} {...p} />
);

const tdVariants = cva('', {
  variants: {
    variant: { grid: 'whitespace-nowrap border-b border-line px-3 py-[9px]', tabular: 'border border-line px-2 py-1.5 align-top' },
  },
  defaultVariants: { variant: 'grid' },
});
export const Td = ({ className, variant, ...p }: TdHTMLAttributes<HTMLTableCellElement> & VariantProps<typeof tdVariants>) => (
  <td className={cn(tdVariants({ variant }), className)} {...p} />
);

/** Edit/Delete icons that appear when the row is hovered or focused. */
export const RowActions = ({ children }: { children: ReactNode }) => (
  <div className="invisible flex gap-0.5 group-hover:visible group-focus-within:visible max-sm:visible">{children}</div>
);
