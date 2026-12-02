import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const Dialog = DialogPrimitive.Root;

const dialogVariants = cva(
  'fixed top-1/2 left-1/2 z-[70] flex max-h-[calc(100vh-32px)] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-lg bg-card text-foreground shadow-pop data-[state=open]:animate-in data-[state=open]:zoom-in-95',
  { variants: { size: { sm: 'w-[440px]', md: 'w-[500px]', lg: 'w-[640px]' } }, defaultVariants: { size: 'md' } },
);

/** Centered modal with a title bar (Horilla "Create Work Type" style). */
export function DialogContent({ title, children, footer, headerActions, size, className, ...props }: ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
  & VariantProps<typeof dialogVariants> & { title: ReactNode; footer?: ReactNode; /** Buttons next to ✕ (e.g. previous / next). */ headerActions?: ReactNode }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-backdrop data-[state=open]:animate-in data-[state=open]:fade-in-0" />
      <DialogPrimitive.Content aria-describedby={undefined} className={cn(dialogVariants({ size }), className)} {...props}>
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <DialogPrimitive.Title className="min-w-0 truncate text-[16.8px] font-bold">{title}</DialogPrimitive.Title>
          <div className="flex shrink-0 items-center gap-2 pl-3">
          {headerActions}
          <DialogPrimitive.Close aria-label="Close" className="grid size-7 place-items-center rounded-full bg-surface-find text-text-label hover:text-foreground">
            <X className="size-3.5" />
          </DialogPrimitive.Close>
          </div>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-border px-5 py-3">{footer}</div>}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
