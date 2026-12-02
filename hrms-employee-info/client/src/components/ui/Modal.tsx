import { useEffect, useRef, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import Icon from '../Icon';
import { Button } from './Button';

const modalVariants = cva('flex max-h-[calc(100vh-32px)] max-w-full animate-pop flex-col rounded-lg bg-surface shadow-pop', {
  variants: { size: { sm: 'w-[420px]', md: 'w-[480px]', lg: 'w-[640px]' } },
  defaultVariants: { size: 'md' },
});

interface ModalProps extends VariantProps<typeof modalVariants> {
  title: string; children: ReactNode; footer?: ReactNode; onClose?: () => void;
}

export function Modal({ title, children, footer, onClose, size }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLElement>('input, select, textarea, [data-autofocus]')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid animate-fade place-items-center bg-ink/45 p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={modalVariants({ size })}>
        <div className="flex items-center justify-between border-b border-line px-[18px] py-3.5">
          <h3 className="text-lg font-bold">{title}</h3>
          <Button variant="ghost" size="iconSm" onClick={onClose} aria-label="Close"><Icon name="x" /></Button>
        </div>
        <div className="overflow-y-auto p-[18px]">{children}</div>
        {footer && <div className="flex gap-2 border-t border-line px-[18px] py-3">{footer}</div>}
      </div>
    </div>
  );
}

const confirmIcon = cva('grid h-9 w-9 shrink-0 place-items-center rounded-full', {
  variants: { tone: { danger: 'bg-danger-soft text-danger', primary: 'bg-primary-soft text-primary' } },
  defaultVariants: { tone: 'danger' },
});

interface ConfirmProps extends VariantProps<typeof confirmIcon> {
  title?: string; message: ReactNode; confirmLabel?: string; busy?: boolean;
  onConfirm: () => void; onCancel: () => void;
}

/** Confirmation dialog for delete / discard actions. `tone` picks the button and icon colour. */
export function ConfirmDialog({ title = 'Confirm', message, confirmLabel = 'Delete', tone = 'danger', busy, onConfirm, onCancel }: ConfirmProps) {
  return (
    <Modal title={title} size="sm" onClose={busy ? undefined : onCancel} footer={(
      <>
        <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy} data-autofocus>
          {busy ? 'Please wait…' : confirmLabel}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
      </>
    )}>
      <div className="flex items-start gap-3">
        <span className={cn(confirmIcon({ tone }))}><Icon name="alert" size={20} /></span>
        <p className="m-0 leading-relaxed">{message}</p>
      </div>
    </Modal>
  );
}
