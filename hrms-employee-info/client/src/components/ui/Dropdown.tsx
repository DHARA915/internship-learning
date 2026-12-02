import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const menuVariants = cva('absolute top-[calc(100%+4px)] z-30 min-w-[220px] rounded-md border border-line bg-surface shadow-pop', {
  variants: { align: { left: 'left-0', right: 'right-0' } },
  defaultVariants: { align: 'left' },
});

interface DropdownProps extends VariantProps<typeof menuVariants> {
  trigger: (s: { open: boolean; toggle: () => void }) => ReactNode;
  children: ReactNode | ((s: { close: () => void }) => ReactNode);
}

/** Click-to-open popover; closes on outside click or Escape. */
export function Dropdown({ trigger, children, align }: DropdownProps) {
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
    <div className="relative" ref={ref}>
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && <div className={menuVariants({ align })}>{typeof children === 'function' ? children({ close }) : children}</div>}
    </div>
  );
}

const itemVariants = cva('flex w-full items-center gap-2 px-3.5 py-2 text-left hover:bg-surface-hover', {
  variants: { selected: { true: 'font-bold text-primary', false: '' } },
  defaultVariants: { selected: false },
});

export const MenuLabel = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn('px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-muted', className)}>{children}</div>
);

export const MenuItem = ({ selected, children, onClick }: { selected?: boolean; children: ReactNode; onClick: () => void }) => (
  <button type="button" className={itemVariants({ selected })} onClick={onClick}>{children}</button>
);
