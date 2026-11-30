import type { ComponentType, ReactNode } from 'react';
import { CommonDialog } from '@/components/common/CommonDialog';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  icon?: ComponentType;
  variant?: 'danger' | 'primary';
  confirmLabel?: string;
  /** Return false to keep the dialog open (e.g. the request failed). */
  onConfirm: () => void | boolean | Promise<void | boolean>;
}

export function ConfirmDialog({ open, onOpenChange, title, description, icon: Icon, variant = 'primary', confirmLabel = 'Confirm', onConfirm }: ConfirmDialogProps) {
  return (
    <CommonDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      icon={Icon ? <Icon /> : undefined}
      saveLabel={confirmLabel}
      saveVariant={variant === 'danger' ? 'destructive' : 'primary'}
      onSubmit={onConfirm}
    >
      {description && <div className="text-sm text-muted-foreground">{description}</div>}
    </CommonDialog>
  );
}
