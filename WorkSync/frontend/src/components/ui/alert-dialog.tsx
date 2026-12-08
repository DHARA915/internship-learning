import type { ReactNode } from 'react';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { cn } from '@/lib/cn';
import { Button } from './button';

interface ConfirmProps {
  open: boolean;
  /** Optional heading above the message (e.g. "Discard changes?"); Horilla's delete prompt has none. */
  title?: string;
  message: ReactNode;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
}

const BUTTON = 'inline-flex h-9 min-w-[60px] items-center justify-center rounded-md px-4 text-sm font-medium text-white transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60';

/**
 * Horilla confirmation: a "?" in a grey ring, the question, green OK and red Cancel.
 * Sits above dialogs (z-80), e.g. Delete from a detail view or an edit dialog.
 */
export function ConfirmDialog({ open, title, message, confirmLabel = 'OK', busy, onConfirm, onOpenChange }: ConfirmProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={(currentOpen) => !busy && onOpenChange(currentOpen)}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[80] bg-backdrop data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-[80] w-[380px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 rounded-md bg-card px-6 pt-5 pb-5 text-center text-foreground shadow-pop data-[state=open]:animate-in data-[state=open]:zoom-in-95">
          <div aria-hidden className="mx-auto grid size-12 place-items-center rounded-full border-2 border-border text-3xl leading-none font-light text-muted-foreground">?</div>
          {title
            ? <AlertDialog.Title className="mt-3 text-base font-semibold">{title}</AlertDialog.Title>
            : <AlertDialog.Title className="sr-only">Please confirm</AlertDialog.Title>}
          <AlertDialog.Description className={cn('text-sm text-text-soft', title ? 'mt-1.5' : 'mt-3')}>{message}</AlertDialog.Description>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="bare" type="button" className={cn(BUTTON, 'bg-success hover:brightness-90 focus-visible:ring-success')} disabled={busy} onClick={onConfirm}>
              {busy ? 'Please wait…' : confirmLabel}
            </Button>
            <AlertDialog.Cancel className={cn(BUTTON, 'bg-destructive hover:brightness-90 focus-visible:ring-destructive')} disabled={busy}>Cancel</AlertDialog.Cancel>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
