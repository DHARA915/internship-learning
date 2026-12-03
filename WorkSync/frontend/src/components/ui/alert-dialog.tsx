import type { ReactNode } from 'react';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { Button } from './button';

interface ConfirmProps {
  open: boolean;
  title?: string;
  message: ReactNode;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
}

/** "Are you sure?" confirmation (Horilla / SweetAlert style). Sits above dialogs (z-80), e.g. Delete from a detail view. */
export function ConfirmDialog({ open, title = 'Are you sure?', message, confirmLabel = 'Confirm', busy, onConfirm, onOpenChange }: ConfirmProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[80] bg-backdrop data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-[80] w-[440px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 rounded-lg bg-card px-6 pt-8 pb-6 text-center text-foreground shadow-pop data-[state=open]:animate-in data-[state=open]:zoom-in-95">
          <div className="mx-auto grid size-[72px] place-items-center rounded-full border-4 border-warning/40 text-4xl font-semibold text-warning">!</div>
          <AlertDialog.Title className="mt-5 text-xl font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-base text-text-soft">{message}</AlertDialog.Description>
          <div className="mt-6 flex justify-center gap-3">
            <Button size="md" className="h-10 px-5 text-base" disabled={busy} onClick={onConfirm}>{busy ? 'Please wait…' : confirmLabel}</Button>
            <AlertDialog.Cancel asChild>
              <Button variant="secondary" size="md" className="h-10 px-5 text-base" disabled={busy}>Cancel</Button>
            </AlertDialog.Cancel>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
