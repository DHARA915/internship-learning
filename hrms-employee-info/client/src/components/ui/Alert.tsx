import type { ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import Icon from '../Icon';

const alertVariants = cva('flex items-center gap-2 rounded-md border border-l-4 px-3 py-2.5 text-xs', {
  variants: {
    tone: {
      danger: 'border-danger/30 border-l-danger bg-danger-soft text-danger',
      success: 'border-success/30 border-l-success-line bg-success-soft text-ink',
      info: 'border-primary-line border-l-primary bg-primary-soft text-primary',
    },
  },
  defaultVariants: { tone: 'danger' },
});

interface AlertProps extends VariantProps<typeof alertVariants> { children: ReactNode; className?: string; icon?: boolean }

export const Alert = ({ tone, children, className, icon = true }: AlertProps) => (
  <div role="alert" className={cn(alertVariants({ tone }), className)}>
    {icon && <Icon name="alert" size={15} />}
    <span>{children}</span>
  </div>
);
