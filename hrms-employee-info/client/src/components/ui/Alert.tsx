import type { ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import Icon from '../Icon';

const alertVariants = cva('flex items-center gap-1.5 rounded border px-3 py-2', {
  variants: {
    tone: {
      danger: 'border-danger-line bg-danger-soft text-danger-ink',
      warning: 'border-warning-line bg-warning-soft text-ink',
      info: 'border-primary/30 bg-primary-soft text-primary-ink',
    },
  },
  defaultVariants: { tone: 'danger' },
});

interface AlertProps extends VariantProps<typeof alertVariants> { children: ReactNode; className?: string; icon?: boolean }

export const Alert = ({ tone, children, className, icon = true }: AlertProps) => (
  <div role="alert" className={cn(alertVariants({ tone }), className)}>
    {icon && <Icon name="alert" />}
    <span>{children}</span>
  </div>
);
