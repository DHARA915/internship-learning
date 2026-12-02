import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Right-side drawer (Horilla filter panel). Built on Radix Dialog: focus trap, Esc, backdrop click. */
export const Sheet = Dialog.Root;
export const SheetTrigger = Dialog.Trigger;
export const SheetClose = Dialog.Close;

export function SheetContent({ title, children, footer, className, ...props }: ComponentPropsWithoutRef<typeof Dialog.Content> & {
  title: ReactNode; footer?: ReactNode;
}) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-backdrop data-[state=open]:animate-in data-[state=open]:fade-in-0" />
      <Dialog.Content
        aria-describedby={undefined}
        className={cn('fixed inset-y-0 right-0 z-50 flex w-[420px] max-w-full flex-col bg-card text-foreground shadow-drawer',
          'data-[state=open]:animate-in data-[state=open]:slide-in-from-right', className)}
        {...props}
      >
        <div className="flex items-center justify-between px-5 py-4">
          <Dialog.Title className="text-[16.8px] font-bold">{title}</Dialog.Title>
          <Dialog.Close aria-label="Close" className="grid size-7 place-items-center rounded-full bg-surface-find text-text-label hover:text-foreground">
            <X className="size-3.5" />
          </Dialog.Close>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="flex items-center justify-between border-t border-border px-5 py-4">{footer}</div>}
      </Dialog.Content>
    </Dialog.Portal>
  );
}
