import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import Icon from '../Icon';
import { Button } from './Button';

const modalVariants = cva('flex max-h-[calc(100vh-32px)] max-w-full animate-pop flex-col rounded-lg bg-surface text-ink shadow-pop', {
  variants: { size: { sm: 'w-[440px]', md: 'w-[500px]', lg: 'w-[640px]' } },
  defaultVariants: { size: 'md' },
});

interface ModalProps extends VariantProps<typeof modalVariants> {
  title: string; children: ReactNode; footer?: ReactNode; onClose?: () => void;
}

/** Standard dialog with title bar (Mass Update, Add Department …). */
export function Modal({ title, children, footer, onClose, size }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLElement>('input, select, textarea, [data-autofocus]')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 grid animate-fade place-items-center bg-backdrop/35 p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={modalVariants({ size })}>
        <div className="flex items-center justify-between border-b border-line-card px-5 py-4">
          <h3 className="text-[16.8px] font-bold">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close"
            className="grid h-7 w-7 place-items-center rounded-full bg-surface-find text-ink-label hover:text-ink">
            <Icon name="x" size={14} />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line-card px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

const confirmIcon = cva('mx-auto grid h-[72px] w-[72px] place-items-center rounded-full border-4', {
  variants: {
    tone: {
      danger: 'border-warning/40 text-warning',
      primary: 'border-primary/40 text-primary',
    },
  },
  defaultVariants: { tone: 'danger' },
});

interface ConfirmProps extends VariantProps<typeof confirmIcon> {
  title?: string; message: ReactNode; confirmLabel?: string; busy?: boolean;
  onConfirm: () => void; onCancel: () => void;
}

/** Centered confirmation dialog (SweetAlert style, as used by Horilla for delete / discard). */
export function ConfirmDialog({ title = 'Are you sure?', message, confirmLabel = 'Confirm', tone = 'danger', busy, onConfirm, onCancel }: ConfirmProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onCancel(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  return createPortal(
    <div className="fixed inset-0 z-50 grid animate-fade place-items-center bg-backdrop/35 p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}>
      <div role="alertdialog" aria-modal="true" aria-label={title}
        className="w-[440px] max-w-full animate-pop rounded-lg bg-surface px-6 pb-6 pt-8 text-center text-ink shadow-pop">
        <div className={cn(confirmIcon({ tone }))}><span className="text-4xl font-semibold leading-none">!</span></div>
        <h3 className="mt-5 text-xl font-semibold">{title}</h3>
        <p className="mt-2 text-base leading-relaxed text-ink-soft">{message}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="primary" size="lg" onClick={onConfirm} disabled={busy} data-autofocus autoFocus>
            {busy ? 'Please wait…' : confirmLabel}
          </Button>
          <Button variant="secondary" size="lg" onClick={onCancel} disabled={busy}>Cancel</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
