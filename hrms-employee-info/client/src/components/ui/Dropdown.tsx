import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const menuVariants = cva('absolute top-[calc(100%+6px)] z-30 min-w-[200px] animate-fade rounded-lg border border-line-card bg-surface py-1.5 text-ink shadow-pop', {
  variants: { align: { left: 'left-0', right: 'right-0' } },
  defaultVariants: { align: 'left' },
});

interface DropdownProps extends VariantProps<typeof menuVariants> {
  trigger: (s: { open: boolean; toggle: () => void }) => ReactNode;
  children: ReactNode | ((s: { close: () => void }) => ReactNode);
  className?: string;
}

/** Click-to-open popover; closes on outside click or Escape. */
export function Dropdown({ trigger, children, align, className }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const close = () => setOpen(false);
  return (
    <div className={cn('relative', className)} ref={ref}>
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && <div className={menuVariants({ align })}>{typeof children === 'function' ? children({ close }) : children}</div>}
    </div>
  );
}

const itemVariants = cva('flex w-full items-center gap-2.5 px-4 py-2 text-left text-xs transition-colors', {
  variants: {
    tone: { default: 'text-ink hover:bg-primary-soft hover:text-primary', danger: 'text-danger hover:bg-danger-soft' },
    selected: { true: 'font-semibold text-primary', false: '' },
  },
  defaultVariants: { tone: 'default', selected: false },
});

export const MenuLabel = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn('px-4 py-1.5 text-[10.5px] font-bold uppercase tracking-wide text-ink-label', className)}>{children}</div>
);

export const MenuItem = ({ selected, tone, children, onClick, disabled }: VariantProps<typeof itemVariants> & {
  children: ReactNode; onClick: () => void; disabled?: boolean;
}) => (
  <button type="button" disabled={disabled} className={cn(itemVariants({ selected, tone }), 'disabled:opacity-40')} onClick={onClick}>{children}</button>
);
