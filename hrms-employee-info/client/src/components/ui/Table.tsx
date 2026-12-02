import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import Icon from '../Icon';

/** Data-grid table (list views) or bordered tabular-section table. */
const tableVariants = cva('w-full border-separate border-spacing-0', {
  variants: { variant: { grid: '', tabular: 'min-w-[640px] border-collapse' } },
  defaultVariants: { variant: 'grid' },
});
export const Table = ({ className, variant, wrapperClassName, ...p }:
  HTMLAttributes<HTMLTableElement> & VariantProps<typeof tableVariants> & { wrapperClassName?: string }) => (
  <div className={cn('overflow-x-auto', wrapperClassName)}>
    <table className={cn(tableVariants({ variant }), className)} {...p} />
  </div>
);

const thVariants = cva('select-none whitespace-nowrap bg-surface-muted text-left font-normal text-ink-soft', {
  variants: {
    variant: {
      // Lavender header row with vertical column dividers
      grid: 'sticky top-0 z-[1] h-11 border-b border-r border-line px-3 text-base last:border-r-0',
      tabular: 'border border-line p-2 text-sm',
    },
    sortable: { true: 'cursor-pointer hover:text-ink' },
  },
  defaultVariants: { variant: 'grid' },
});
export const Th = ({ className, variant, sortable, ...p }: ThHTMLAttributes<HTMLTableCellElement> & VariantProps<typeof thVariants>) => (
  <th className={cn(thVariants({ variant, sortable }), className)} {...p} />
);

/** Header label with the ⇅ sort indicator pinned to the right edge. */
export const SortLabel = ({ label, dir }: { label: ReactNode; dir?: 'asc' | 'desc' | null }) => (
  <span className="flex items-center justify-between gap-3">
    <span>{label}</span>
    <Icon name={dir === 'asc' ? 'arrowUp' : dir === 'desc' ? 'arrowDown' : 'sort'} size={15}
      className={dir ? 'text-primary' : 'text-ink-faint'} />
  </span>
);

const trVariants = cva('group', {
  variants: {
    interactive: { true: 'cursor-pointer hover:bg-surface-hover', false: '' },
    selected: { true: 'bg-surface-selected hover:bg-surface-selected', false: 'bg-surface' },
  },
  defaultVariants: { interactive: false, selected: false },
});
export const Tr = ({ className, interactive, selected, ...p }: HTMLAttributes<HTMLTableRowElement> & VariantProps<typeof trVariants>) => (
  <tr className={cn(trVariants({ interactive, selected }), className)} {...p} />
);

const tdVariants = cva('', {
  variants: {
    variant: {
      // Tall white rows with light horizontal + vertical rules
      grid: 'h-[60px] whitespace-nowrap border-b border-r border-line-soft px-3 text-base text-ink last:border-r-0',
      tabular: 'border border-line px-2 py-1.5 align-top',
    },
  },
  defaultVariants: { variant: 'grid' },
});
export const Td = ({ className, variant, ...p }: TdHTMLAttributes<HTMLTableCellElement> & VariantProps<typeof tdVariants>) => (
  <td className={cn(tdVariants({ variant }), className)} {...p} />
);

/** Edit/Delete icons that appear when the row is hovered or focused. */
export const RowActions = ({ children }: { children: ReactNode }) => (
  <div className="invisible flex justify-center gap-0.5 group-hover:visible group-focus-within:visible max-sm:visible">{children}</div>
);
