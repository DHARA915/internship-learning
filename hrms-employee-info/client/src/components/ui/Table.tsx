import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import Icon from '../Icon';

/**
 * Horilla-style data grid: separated cells (2px spacing), each cell a bordered box.
 * `tabular` is the plain bordered table used inside forms.
 */
const tableVariants = cva('w-full', {
  variants: {
    variant: {
      grid: 'border-separate border-spacing-[2px]',
      tabular: 'min-w-[640px] border-collapse',
    },
  },
  defaultVariants: { variant: 'grid' },
});
export const Table = ({ className, variant, wrapperClassName, ...p }:
  HTMLAttributes<HTMLTableElement> & VariantProps<typeof tableVariants> & { wrapperClassName?: string }) => (
  <div className={cn('overflow-x-auto', wrapperClassName)}>
    <table className={cn(tableVariants({ variant }), className)} {...p} />
  </div>
);

const thVariants = cva('select-none whitespace-nowrap text-left font-medium text-ink', {
  variants: {
    variant: {
      grid: 'sticky top-0 z-[2] h-[42px] rounded-sm border border-line bg-surface-cell px-1.5 text-base',
      tabular: 'border border-line-card bg-surface-head p-2 text-xs',
    },
    sortable: { true: 'cursor-pointer' },
    /** pinned column: left (checkbox / Employee) or right (Actions) */
    pin: { none: '', left: 'left-0 z-[3]', left2: 'left-[36px] z-[3]', right: 'right-0 z-[3]' },
  },
  compoundVariants: [{ variant: 'grid', pin: ['left', 'left2', 'right'], className: 'sticky' }],
  defaultVariants: { variant: 'grid', pin: 'none' },
});
export const Th = ({ className, variant, sortable, pin, ...p }: ThHTMLAttributes<HTMLTableCellElement> & VariantProps<typeof thVariants>) => (
  <th className={cn(thVariants({ variant, sortable, pin }), className)} {...p} />
);

/** Header label with Horilla's ⇅ sort glyph (brand colour) before the text. */
export const SortLabel = ({ label, dir }: { label: ReactNode; dir?: 'asc' | 'desc' | null }) => (
  <span className="flex items-center gap-1.5 py-1.5">
    <Icon name={dir === 'asc' ? 'arrowUp' : dir === 'desc' ? 'arrowDown' : 'sortUpDown'} size={15} className="text-primary" />
    <span>{label}</span>
  </span>
);

const trVariants = cva('group', {
  variants: {
    interactive: { true: 'cursor-pointer', false: '' },
    selected: { true: '[&>td]:bg-primary-soft', false: '' },
  },
  defaultVariants: { interactive: false, selected: false },
});
export const Tr = ({ className, interactive, selected, ...p }: HTMLAttributes<HTMLTableRowElement> & VariantProps<typeof trVariants>) => (
  <tr className={cn(trVariants({ interactive, selected }), className)} {...p} />
);

const tdVariants = cva('', {
  variants: {
    variant: {
      grid: 'h-10 max-w-[260px] truncate rounded-sm border border-line bg-surface-cell px-1.5 text-base text-ink-soft ' +
        'group-hover:border-primary-line',
      tabular: 'border border-line-card px-2 py-1.5 align-top',
    },
    pin: { none: '', left: 'sticky left-0 z-[1]', left2: 'sticky left-[36px] z-[1]', right: 'sticky right-0 z-[1]' },
  },
  defaultVariants: { variant: 'grid', pin: 'none' },
});
export const Td = ({ className, variant, pin, ...p }: TdHTMLAttributes<HTMLTableCellElement> & VariantProps<typeof tdVariants>) => (
  <td className={cn(tdVariants({ variant, pin }), className)} {...p} />
);

/** Row of square action buttons (always visible, as in Horilla). */
export const RowActions = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center justify-center gap-1">{children}</div>
);
